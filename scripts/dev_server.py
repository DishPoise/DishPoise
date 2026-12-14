"""本地无缓存多线程前端预览静态服务器
强制返回 Cache-Control: no-store，并以多线程并发响应浏览器资源请求，避免脚本漏加载
"""

import http.server
import json
import os
import socket
import sys
import tempfile

# 双击启动、后台管理和命令行启动都从接口契约读取同一个预览地址
PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(PROJECT_DIR, "frontend")
sys.path.insert(0, PROJECT_DIR)
from backend import catalog_api, recipe_creation, recipe_search
from backend.public_data import API_CONTRACT, REQUEST_RULES

PREVIEW = API_CONTRACT["preview"]
SERVER_HOST = PREVIEW["host"]
SERVER_PORT = int(os.environ.get("DISHPOISE_PORT") or PREVIEW["port"])
# 手机页面会同时加载多张图片，给等待处理的连接留出队列
SERVER_QUEUE_SIZE = 64
# 启动前只给现有服务半秒回应，避免重复启动时一直等下去
PORT_CHECK_SECONDS = 0.5
# 默认使用云端账号，只有本机联调旧接口时才开启 MySQL
ENABLE_LEGACY_MYSQL = os.environ.get("DISHPOISE_LEGACY_MYSQL") == "1"


def reject_nonfinite(value):
    """标准 JSON 不接受无穷大或非数字标记"""
    raise ValueError("无效数字 " + value)


class MultiThreadPreviewServer(http.server.ThreadingHTTPServer):
    """多线程静态服务容器，扩大并发排队上限以应对浏览器多资源并发刷新"""

    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = SERVER_QUEUE_SIZE


class NoCacheRequestHandler(http.server.SimpleHTTPRequestHandler):
    """继承标准静态文件处理器，固定根目录并禁用浏览器缓存"""

    def __init__(self, request, client_address, server):
        """只提供前端目录里的文件，模型和服务端配置留在电脑上"""
        http.server.SimpleHTTPRequestHandler.__init__(
            self,
            request,
            client_address,
            server,
            directory=FRONTEND_DIR
        )

    def end_headers(self):
        """在每个响应末尾注入禁止缓存头，确保刷新即加载最新代码"""
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        http.server.SimpleHTTPRequestHandler.end_headers(self)

    def send_json(self, status, data, cookie=None):
        """用状态码与 UTF-8 JSON 返回搜谱结果"""
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        if cookie is not None:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        """提供菜谱和菜价接口，其余地址继续按静态文件处理"""
        if not self.path.startswith("/api/"):
            http.server.SimpleHTTPRequestHandler.do_GET(self)
            return
        api_key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
        try:
            result = catalog_api.handle_catalog_get(self.path, bool(api_key))
        except (OSError, ValueError, KeyError, TypeError):
            self.send_json(500, {"error": "暂时无法读取菜谱数据"})
            return
        self.send_json(result[0], result[1])

    def serve_account(self):
        """按需加载账号服务，离线预览仍可使用本地菜谱"""
        if not ENABLE_LEGACY_MYSQL:
            self.send_json(404, {"error": "当前版本请使用云端账号"})
            return
        try:
            from backend import accounts
        except ImportError:
            self.send_json(503, {"error": "账号服务未安装，请先安装后端依赖"})
            return
        response = accounts.handle_account(self)
        self.send_json(response[0], response[1], response[2])

    def serve_creation(self, selection):
        """在本机生成一道菜，区分未安装、正在使用和生成超时"""
        try:
            result = recipe_creation.generate_recipe(selection)
        except FileNotFoundError:
            self.send_json(503, {"error": "电脑尚未安装本机模型，请先按项目说明安装"})
            return
        except BlockingIOError:
            self.send_json(429, {"error": "模型还在处理上一道菜，请稍后重试"})
            return
        except TimeoutError:
            self.send_json(504, {"error": "这次生成超时，请精简要求后重试"})
            return
        except (RuntimeError, OSError, ValueError, KeyError, IndexError, TypeError):
            self.send_json(502, {"error": "本机生成未完成，请重试或切换离线试配"})
            return
        self.send_json(200, result)

    def do_POST(self):
        """分发账号、搜谱和自创菜请求"""
        if self.path.startswith("/api/v1/account/"):
            self.serve_account()
            return
        if self.path not in (recipe_search.AI_SEARCH_PATH, recipe_creation.CREATE_PATH):
            self.send_error(404)
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"error": "请使用 JSON 格式"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > REQUEST_RULES["maxBodyBytes"]:
                raise ValueError("请求长度无效")
            request_data = json.loads(self.rfile.read(length), parse_constant=reject_nonfinite)
            if self.path == recipe_creation.CREATE_PATH:
                selection = recipe_creation.validate_creation(request_data)
                self.serve_creation(selection)
                return
            recipe_search.validate_recipe_search(request_data)
        except (ValueError, RecursionError):
            self.send_json(400, {"error": "请检查食材、菜系和口味要求"})
            return

        api_key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
        if not api_key:
            self.send_json(503, {"error": "尚未配置在线搜谱"})
            return
        try:
            candidate_id = recipe_search.rank_recipe_candidates(request_data, api_key)
        except (OSError, ValueError, KeyError, IndexError, TypeError, AttributeError):
            self.send_json(502, {"error": "在线搜谱暂时不可用"})
            return
        self.send_json(200, {"candidate_id": candidate_id})


def ensure_safe_output_streams():
    """在 pythonw 无控制台模式下把空输出流重定向到临时日志文件，避免写入报错"""
    log_path = os.path.join(tempfile.gettempdir(), "zaowei_dev_server.log")
    if sys.stdout is None:
        sys.stdout = open(log_path, "a", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(log_path, "a", encoding="utf-8")


def is_port_already_serving(host, port):
    """检测目标端口是否已有实例在监听，避免重复开机启动冲突"""
    probe = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    probe.settimeout(PORT_CHECK_SECONDS)
    try:
        probe.connect((host, port))
        return True
    except OSError:
        return False
    finally:
        probe.close()


def start_preview_server():
    """启动本地多线程预览服务并持续监听请求"""
    ensure_safe_output_streams()
    if is_port_already_serving(SERVER_HOST, SERVER_PORT):
        print("Preview server already running at http://" + SERVER_HOST + ":" + str(SERVER_PORT) + "/")
        sys.stdout.flush()
        return
    httpd = MultiThreadPreviewServer((SERVER_HOST, SERVER_PORT), NoCacheRequestHandler)
    print("Serving frontend (multi-thread, no-cache) at http://" + SERVER_HOST + ":" + str(SERVER_PORT) + "/")
    sys.stdout.flush()
    httpd.serve_forever()


if __name__ == "__main__":
    start_preview_server()

"""只在第一次生成时启动本机 Qwen，预览页与模型都只监听回环地址"""

import atexit
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import threading
import time
from http.client import HTTPConnection

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / ".local" / "ai"
MODEL = FOLDER / "Qwen3-1.7B-Q8_0.gguf"
SERVER = FOLDER / "llama" / "llama-server.exe"
HOST = "127.0.0.1"
# 上下文长度按 token 计，包含输入的示例和模型要写出的菜谱
CONTEXT_SIZE = 4096
# 以下时长都以秒计。长时间没有新请求就关闭模型，把内存还给其他程序
IDLE_SECONDS = 180
START_SECONDS = 35
RESPONSE_SECONDS = 60
POLL_SECONDS = 0.3
HEALTH_TIMEOUT_SECONDS = 1


def available_port():
    """让系统挑一个空闲的本机端口，避免冲突"""
    with socket.socket() as listener:
        listener.bind((HOST, 0))
        return listener.getsockname()[1]


class LocalModel:
    """管理本机模型进程，同一时刻只让一个菜谱请求占用显存"""

    def __init__(self):
        """空闲时不启动推理程序"""
        self.process = None
        self.port = None
        self.access = None
        self.lock = threading.Lock()

    def stop(self):
        """仅结束当前预览服务自己创建的进程"""
        if self.process and self.process.poll() is None:
            self.process.terminate()
            self.process.wait(timeout=5)
        self.process = None

    def start(self):
        """以离线模式加载模型，关闭聊天网页和工具调用"""
        if self.process and self.process.poll() is None:
            return
        if not MODEL.is_file() or not SERVER.is_file():
            raise FileNotFoundError("尚未安装本机模型")
        self.port = available_port()
        self.access = secrets.token_urlsafe(32)
        environment = os.environ.copy()
        environment["LLAMA_API_KEY"] = self.access
        command = [
            str(SERVER), "--model", str(MODEL), "--alias", "dishpoise",
            "--host", HOST, "--port", str(self.port),
            "--ctx-size", str(CONTEXT_SIZE), "--parallel", "1",
            "--offline", "--no-webui", "--no-agent", "--no-slots",
            "--reasoning", "off", "--sleep-idle-seconds", str(IDLE_SECONDS)
        ]
        flags = 0
        if os.name == "nt":
            flags = subprocess.CREATE_NO_WINDOW
        self.process = subprocess.Popen(
            command, cwd=FOLDER, env=environment, creationflags=flags,
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        self.wait_until_ready()

    def wait_until_ready(self):
        """首次载入权重需要几秒，等待模型就绪后再提交配方"""
        deadline = time.monotonic() + START_SECONDS
        while time.monotonic() < deadline and self.process.poll() is None:
            connection = HTTPConnection(HOST, self.port, timeout=HEALTH_TIMEOUT_SECONDS)
            try:
                connection.request("GET", "/health")
                if connection.getresponse().status == 200:
                    return
            except OSError:
                pass
            finally:
                connection.close()
            time.sleep(POLL_SECONDS)
        self.stop()
        raise RuntimeError("本机模型启动失败")

    def complete(self, payload):
        """向本机模型发送一份请求，返回生成的 JSON 对象"""
        if not self.lock.acquire(blocking=False):
            raise BlockingIOError("正在生成另一道菜")
        try:
            self.start()
            return self.send(payload)
        finally:
            self.lock.release()

    def send(self, payload):
        """直接连接本机回环地址，避免将食材经过系统代理"""
        headers = {"Content-Type": "application/json", "Authorization": "Bearer " + self.access}
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        connection = HTTPConnection(HOST, self.port, timeout=RESPONSE_SECONDS)
        try:
            connection.request("POST", "/v1/chat/completions", body, headers)
            response = connection.getresponse()
            if response.status != 200:
                raise RuntimeError("模型请求失败 " + str(response.status))
            answer = json.load(response)
            content = answer["choices"][0]["message"]["content"]
            return json.loads(content)
        finally:
            connection.close()


MODEL_SERVICE = LocalModel()
atexit.register(MODEL_SERVICE.stop)

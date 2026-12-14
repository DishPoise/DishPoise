"""注册、登录、资料保存和退出共用一个 MySQL 账号库"""

import hashlib
from http.cookies import SimpleCookie
import json
import os
from pathlib import Path
import re
import secrets
from threading import BoundedSemaphore, Lock
import time

from argon2 import PasswordHasher, Type
from argon2.exceptions import VerifyMismatchError
import mysql.connector


# 旧版 MySQL 联调接口。登录凭据只放在会话 Cookie 中，有效期按秒计
API_PREFIX = "/api/v1/account/"
COOKIE = "dishpoise_session"
SESSION_SECONDS = 7 * 24 * 60 * 60
# 请求体按字节限制，昵称、个人签名和密码长度按字符限制
MAX_BODY = 4096
MAX_NICKNAME = 12
MAX_BIO = 30
MIN_PASSWORD = 6
MAX_PASSWORD = 128
# 数据库连接池大小，以及同一来源在时间窗口内允许的尝试次数
POOL_SIZE = 6
# 每次登录最多顺带清理多少条过期会话，避免占用连接太久
SESSION_CLEANUP_BATCH = 100
MAX_ATTEMPTS = 15
WINDOW_SECONDS = 60
# 每次计算密码摘要占用的内存按 KiB 计，并限制同时计算的请求数
PASSWORD_HASH = PasswordHasher(type=Type.ID, memory_cost=65536, time_cost=3, parallelism=1)
LOGIN_SLOTS = BoundedSemaphore(2)
ATTEMPTS = {}
ATTEMPTS_LOCK = Lock()


class AccountError(Exception):
    """保存客户端可以直接展示的错误信息和状态码"""

    def __init__(self, status, message):
        """把提示交给异常基类，另存 HTTP 状态码供接口响应使用"""
        super().__init__(message)
        self.status = status


def connect():
    """读取服务端专用配置，连接池中的连接在请求结束后归还"""
    filename = os.environ.get("DISHPOISE_DB_CONFIG")
    if filename:
        path = Path(filename)
    else:
        folder = Path(os.environ["LOCALAPPDATA"])
        path = folder / "DishPoise" / "mysql-dev" / "account.json"
    settings = json.loads(path.read_text(encoding="utf-8"))
    return mysql.connector.connect(
        host=settings["host"],
        port=settings["port"],
        user=settings["user"],
        password=settings["password"],
        database=settings["database"],
        charset="utf8mb4",
        connection_timeout=4,
        pool_name="dishpoise",
        pool_size=POOL_SIZE
    )


def check_frequency(address):
    """限制连续提交的次数，并清理已过期的计数"""
    now = time.monotonic()
    with ATTEMPTS_LOCK:
        for host in list(ATTEMPTS):
            if ATTEMPTS[host]["until"] <= now:
                del ATTEMPTS[host]
        if address not in ATTEMPTS:
            ATTEMPTS[address] = {"count": 0, "until": now + WINDOW_SECONDS}
        record = ATTEMPTS[address]
        if record["count"] >= MAX_ATTEMPTS:
            raise AccountError(429, "操作频繁，请稍后再试")
        record["count"] = record["count"] + 1


def text_field(body, key):
    """读取表单的文本字段，拒绝数组和嵌套对象"""
    value = body.get(key, "")
    if not isinstance(value, str):
        raise AccountError(400, "表单格式有误")
    return value


def nickname(body):
    """检查昵称长度，去掉首尾空格"""
    value = text_field(body, "nickname").strip()
    if not value or len(value) > MAX_NICKNAME:
        raise AccountError(400, f"请填写 1 至 {MAX_NICKNAME} 个字的昵称")
    return value


def create_user(cursor, phone, password, body):
    """密码使用带独立盐值的 Argon2id 哈希，手机号由唯一索引保证不重复"""
    display_name = nickname(body)
    encoded = PASSWORD_HASH.hash(password)
    try:
        cursor.execute(
            "INSERT INTO accounts (phone, password_hash, nickname) VALUES (%s, %s, %s)",
            (phone, encoded, display_name)
        )
    except mysql.connector.IntegrityError as error:
        if error.errno == 1062:
            raise AccountError(409, "这个手机号已注册，请直接登录") from error
        raise
    return cursor.lastrowid


def verify_user(cursor, phone, password):
    """校验账号状态和密码，只返回数据库中的账号编号"""
    cursor.execute("SELECT id, password_hash, enabled FROM accounts WHERE phone = %s", (phone,))
    account = cursor.fetchone()
    if not account or not account["enabled"]:
        raise AccountError(401, "手机号或密码不正确")
    try:
        PASSWORD_HASH.verify(account["password_hash"], password)
    except VerifyMismatchError as error:
        raise AccountError(401, "手机号或密码不正确") from error
    return account["id"]


def authenticate(cursor, body, register):
    """限制同时执行的密码计算数量，避免多个大内存任务挤占预览服务"""
    phone = text_field(body, "phone").strip()
    password = text_field(body, "password")
    if not re.fullmatch(r"1[3-9][0-9]{9}", phone):
        raise AccountError(400, "请输入 11 位手机号")
    if len(password) < MIN_PASSWORD or len(password) > MAX_PASSWORD or not password.strip():
        raise AccountError(400, f"密码长度需为 {MIN_PASSWORD} 至 {MAX_PASSWORD} 个字符")
    if not LOGIN_SLOTS.acquire(blocking=False):
        raise AccountError(429, "登录服务繁忙，请稍后再试")
    try:
        if register:
            return create_user(cursor, phone, password, body)
        return verify_user(cursor, phone, password)
    finally:
        LOGIN_SLOTS.release()


def session_key(token):
    """数据库只保存随机会话标识的摘要"""
    return hashlib.sha256(token.encode("utf-8")).digest()


def current_user(cursor, token):
    """每次恢复登录或修改资料时，都核对会话有效期和账号状态"""
    cursor.execute(
        "SELECT a.id FROM accounts a JOIN account_sessions s ON a.id = s.account_id "
        "WHERE s.token_hash = %s AND s.expires_at > UTC_TIMESTAMP() AND a.enabled = 1",
        (session_key(token),)
    )
    row = cursor.fetchone()
    if not row:
        raise AccountError(401, "请先登录")
    return row["id"]


def profile(cursor, user_id):
    """仅返回界面要展示的昵称、签名和掩码手机号"""
    cursor.execute("SELECT phone, nickname, biography FROM accounts WHERE id = %s", (user_id,))
    row = cursor.fetchone()
    phone = row["phone"]
    return {"phone": phone[:3] + "****" + phone[-4:], "nickname": row["nickname"], "bio": row["biography"]}


def dispatch(cursor, action, body, token):
    """处理一次账号操作，返回公开资料和需要更新的会话标识"""
    if action == "logout":
        cursor.execute("DELETE FROM account_sessions WHERE token_hash = %s", (session_key(token),))
        return {}, ""
    if action in ("register", "login"):
        user_id = authenticate(cursor, body, action == "register")
        cursor.execute(
            "DELETE FROM account_sessions WHERE expires_at <= UTC_TIMESTAMP() LIMIT %s",
            (SESSION_CLEANUP_BATCH,)
        )
        cursor.execute("DELETE FROM account_sessions WHERE token_hash = %s", (session_key(token),))
        new_token = secrets.token_urlsafe(32)
        cursor.execute(
            "INSERT INTO account_sessions (account_id, token_hash, expires_at) "
            "VALUES (%s, %s, DATE_ADD(UTC_TIMESTAMP(), INTERVAL %s SECOND))",
            (user_id, session_key(new_token), SESSION_SECONDS)
        )
        return profile(cursor, user_id), new_token

    user_id = current_user(cursor, token)
    if action == "profile":
        bio = text_field(body, "bio").strip()
        if len(bio) > MAX_BIO:
            raise AccountError(400, f"签名最多 {MAX_BIO} 个字")
        cursor.execute(
            "UPDATE accounts SET nickname = %s, biography = %s WHERE id = %s",
            (nickname(body), bio, user_id)
        )
    return profile(cursor, user_id), None


def transact(action, body, token):
    """将注册与会话写入放在同一事务中，失败时一起回滚"""
    connection = connect()
    try:
        with connection.cursor(dictionary=True) as cursor:
            result = dispatch(cursor, action, body, token)
        connection.commit()
        return result
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def make_cookie(token, local):
    """浏览器只接收 HttpOnly 会话标识，公网使用 HTTPS"""
    lifetime = SESSION_SECONDS
    if not token:
        lifetime = 0
    cookie = f"{COOKIE}={token}; Path={API_PREFIX}; HttpOnly; SameSite=Strict; Max-Age={lifetime}"
    if not local:
        cookie = cookie + "; Secure"
    return cookie


def handle_account(handler):
    """只接受应用发送的 JSON 请求，返回状态码、公开资料和可选的 Cookie"""
    action = handler.path[len(API_PREFIX):]
    if action not in ("register", "login", "session", "profile", "logout"):
        return 404, {"error": "账号接口不存在"}, None
    if handler.headers.get_content_type() != "application/json" or handler.headers.get("X-DishPoise") != "app":
        return 400, {"error": "账号请求格式有误"}, None
    host = handler.headers.get("Host", "")
    port = handler.server.server_port
    local = host in (f"127.0.0.1:{port}", f"localhost:{port}")
    try:
        length = int(handler.headers.get("Content-Length", "0"))
        if length < 1 or length > MAX_BODY:
            raise AccountError(400, "请检查输入长度")
        body = json.loads(handler.rfile.read(length))
        if not isinstance(body, dict):
            raise AccountError(400, "表单格式有误")
        cookies = SimpleCookie(handler.headers.get("Cookie", ""))
        token = ""
        if COOKIE in cookies:
            token = cookies[COOKIE].value
        if action in ("register", "login"):
            check_frequency(handler.client_address[0])
        result, replacement = transact(action, body, token)
        cookie = None
        if replacement is not None:
            cookie = make_cookie(replacement, local)
        return 200, result, cookie
    except AccountError as error:
        return error.status, {"error": str(error)}, None
    except (OSError, KeyError, mysql.connector.Error):
        return 503, {"error": "账号服务暂未连接，请稍后重试"}, None
    except (ValueError, TypeError):
        return 400, {"error": "账号请求格式有误"}, None

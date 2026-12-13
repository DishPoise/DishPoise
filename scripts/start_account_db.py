"""在 Windows 上使用现有 MySQL 程序启动独立的本机联调数据库"""

import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import time


HOME = Path(os.environ["LOCALAPPDATA"]) / "DishPoise" / "mysql-dev"
DATA = HOME / "data"
CONFIG = HOME / "account.json"
SCHEMA = Path(__file__).resolve().parents[1] / "backend" / "accounts.sql"
HOST = "127.0.0.1"
PORT = 33186
DATABASE = "dishpoise"
USER = "dishpoise_app"
START_TIMEOUT = 60


def listening():
    """检查项目专用端口是否已有服务"""
    try:
        with socket.create_connection((HOST, PORT), timeout=1):
            return True
    except OSError:
        return False


def prepare_database(command):
    """仅在项目专用目录为空时初始化，建表后授予应用所需的读写权限"""
    if DATA.exists():
        raise SystemExit("数据库目录已存在，请检查专用配置文件")
    subprocess.run(command + ["--initialize"], check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    password = secrets.token_hex(32)
    config = {"host": HOST, "port": PORT, "database": DATABASE, "user": USER, "password": password}
    commands = [
        f"CREATE DATABASE {DATABASE} CHARACTER SET utf8mb4;",
        f"USE {DATABASE};"
    ]
    # 初始化文件的每条命令需要独占一行
    lines = []
    for line in SCHEMA.read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.startswith("--"):
            lines.append(line.strip())
        if line.endswith(";"):
            commands.append(" ".join(lines))
            lines = []
    identity = f"'{USER}'@'{HOST}'"
    commands.append(f"CREATE USER {identity} IDENTIFIED BY '{password}';")
    commands.append(f"GRANT SELECT, INSERT, UPDATE, DELETE ON {DATABASE}.* TO {identity};")
    setup = HOME / "first-start.sql"
    setup.write_text("\n".join(commands) + "\n", encoding="utf-8")
    CONFIG.write_text(json.dumps(config), encoding="utf-8")


def start():
    """新建或重新打开本项目实例，数据目录与其他 MySQL 服务分开"""
    program = shutil.which("mysqld")
    if not program:
        raise SystemExit("请把 MySQL 的 bin 目录加入 PATH")
    if listening():
        if CONFIG.exists():
            print("本机账号库正在运行")
            return
        raise SystemExit("项目端口被占用，请更换专用端口")
    HOME.mkdir(parents=True, exist_ok=True)
    base = Path(program).resolve().parents[1]
    command = [
        program, "--no-defaults", "--basedir=" + str(base), "--datadir=" + str(DATA),
        "--log-error=" + str(HOME / "server.log"), "--mysqlx=OFF",
        "--bind-address=" + HOST, "--port=" + str(PORT), "--secure-file-priv=NULL",
        "--innodb-buffer-pool-size=64M", "--max-connections=30"
    ]
    if not CONFIG.exists():
        prepare_database(command)
    setup = HOME / "first-start.sql"
    if setup.exists():
        command.append("--init-file=" + str(setup))
    server = subprocess.Popen(command, creationflags=subprocess.CREATE_NO_WINDOW)
    deadline = time.monotonic() + START_TIMEOUT
    while time.monotonic() < deadline:
        if server.poll() is not None:
            break
        if listening():
            setup.unlink(missing_ok=True)
            print("本机账号库已启动", HOST, PORT)
            return
        time.sleep(0.5)
    raise SystemExit("启动失败，请查看项目数据库日志 " + str(HOME / "server.log"))


if __name__ == "__main__":
    start()

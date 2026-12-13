"""在项目的独立联调库里检查账号和多设备会话，测试结束后回滚"""

import os
from pathlib import Path
import secrets
import sys


sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend import accounts


def expect_error(cursor, action, body, token, status):
    """核对账号接口返回的拒绝原因"""
    try:
        accounts.dispatch(cursor, action, body, token)
    except accounts.AccountError as error:
        assert error.status == status
        return
    raise AssertionError("账号操作应被拒绝 " + action)


def check_accounts(cursor):
    """在一笔事务里模拟注册、换设备、保存资料、退出和统一停用"""
    phone = "190" + str(secrets.randbelow(90000000) + 10000000)
    body = {"phone": phone, "nickname": "联调用户"}
    body["password"] = secrets.token_hex(3)[:5]
    expect_error(cursor, "register", body, "", 400)
    body["password"] = secrets.token_hex(3)
    first = accounts.dispatch(cursor, "register", body, "")
    assert first[0]["phone"] == phone[:3] + "****" + phone[-4:]
    expect_error(cursor, "register", body, "", 409)
    cursor.execute("SELECT id, password_hash FROM accounts WHERE phone = %s", (phone,))
    account = cursor.fetchone()
    assert account["password_hash"].startswith("$argon2id$")

    second = accounts.dispatch(cursor, "login", body, "")
    assert second[1] != first[1]
    changes = {"nickname": "新昵称", "bio": "番茄炒蛋"}
    accounts.dispatch(cursor, "profile", changes, first[1])
    other = accounts.dispatch(cursor, "session", {}, second[1])
    assert other[0]["nickname"] == changes["nickname"]
    assert other[0]["bio"] == changes["bio"]

    # 退出一台设备后，另一台仍可使用
    accounts.dispatch(cursor, "logout", {}, second[1])
    expect_error(cursor, "session", {}, second[1], 401)
    assert accounts.current_user(cursor, first[1]) == account["id"]

    # 统一停用账号后，所有设备的资料请求都失效
    third = accounts.dispatch(cursor, "login", body, "")
    cursor.execute("UPDATE accounts SET enabled = 0 WHERE id = %s", (account["id"],))
    expect_error(cursor, "session", {}, first[1], 401)
    expect_error(cursor, "profile", changes, third[1], 401)
    expect_error(cursor, "login", body, "", 401)


def main():
    """仅在项目建立的本机测试库执行，外部数据库保持原样"""
    if os.environ.get("DISHPOISE_DB_CONFIG"):
        raise SystemExit("请在独立的本机联调库运行测试")
    connection = accounts.connect()
    try:
        with connection.cursor(dictionary=True) as cursor:
            check_accounts(cursor)
        print("ACCOUNT_TESTS_PASSED")
    finally:
        connection.rollback()
        connection.close()


if __name__ == "__main__":
    main()

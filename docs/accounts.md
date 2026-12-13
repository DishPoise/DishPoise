# 饭事有谱账号服务

账号和会话由后端统一管理。不同设备连接同一个服务后，用户可以在另一台设备登录并读取昵称与个人签名。菜谱、笔记、口味、城市和预算继续由各设备保存。

## Windows 本机联调

在已经安装 MySQL 并能从 PATH 找到 mysqld 的电脑上，在项目根目录运行以下命令。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run db:start
.\.venv\Scripts\python.exe -B scripts/verify_accounts.py
$env:DISHPOISE_PORT = "18081"
.\.venv\Scripts\python.exe -B scripts/dev_server.py
```

打开 [本机账号联调页](http://127.0.0.1:18081/)，进入「我的 → 个人信息设置 → 新用户注册」。应用把手机号作为登录名。当前没有短信验证，联调时请使用测试资料。

[本机启动脚本](../scripts/start_account_db.py) 仅监听 127.0.0.1 的 33186 端口，独立数据目录为 `%LOCALAPPDATA%\DishPoise\mysql-dev`。首次启动会建库和建表，生成应用专用连接配置。后续重启电脑后再次运行 `npm run db:start`。已有的 Windows MySQL 服务各自独立。配置和数据留在用户目录内，提交仓库前检查文件清单。

账号联调测试在同一笔事务内覆盖注册、重复注册、两端登录、修改个人资料、单设备退出和统一停用账号，结束后回滚。

## 服务端与手机

[表结构](../backend/accounts.sql) 采用 InnoDB 和 utf8mb4。accounts 用唯一索引区分手机号，密码以 Argon2id 哈希保存。account_sessions 记录随机会话标识的摘要和七天有效期。客户端通过 HttpOnly Cookie 维持登录，服务端在每次恢复登录和写资料前检查会话与账号状态。退出只撤销本次会话。停用账号后各设备下一次请求会被拒绝。永久撤销旧会话还需删除该账号的会话记录。

所有接口都使用 POST、JSON 请求体和 `X-DishPoise: app` 请求头。客户端显示脱敏手机号。

| 路径 | 用途 |
| --- | --- |
| /api/v1/account/register | 用手机号、密码、昵称注册并登录 |
| /api/v1/account/login | 登录并创建本次会话 |
| /api/v1/account/session | 读取当前账号资料 |
| /api/v1/account/profile | 保存昵称和个人签名 |
| /api/v1/account/logout | 撤销本次会话 |

## 面向公网用户

1. 用正式 MySQL 实例初始化表结构，后端通过内网访问数据库。连接配置使用 JSON 文件，字段为 host、port、database、user 和 password。将服务端环境变量 `DISHPOISE_DB_CONFIG` 指向该文件。
2. 部署可长期运行的 HTTPS 账号服务。生产环境需配置访问限流、备份恢复、短信验证和隐私管理。项目中的 Python 预览服务用于本机联调。
3. 在 [API 配置](../frontend/scripts/services/api_client.js) 中设置 androidBaseUrl 为 HTTPS 服务域名。手机只访问后端。若同时使用在线菜价和搜谱，域名下也应提供相应接口。
4. 重新构建 Android 包，在真实设备验证注册、Cookie 恢复、切换网络、退出和账号停用。GitHub Releases 负责发布安装包，账号服务单独部署。

实现参考 [MySQL InnoDB](https://dev.mysql.com/doc/refman/8.4/en/innodb-storage-engine.html)、[OWASP 密码存储指南](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) 和 [OWASP 会话管理指南](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)。

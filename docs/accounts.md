# 饭事有谱内测账号

1.5.0 起，手机和网页直接通过 HTTPS 访问 Supabase 东京项目。电脑关机后手机也能登录。打开「我的 → 登录 / 注册 → 新用户注册」，输入用户名、厨房昵称和密码。以后只需用户名和密码。

- 用户名为 3 至 15 位汉字、英文字母、数字或下划线。全角字符统一转换，英文字母不区分大小写
- 密码至少 12 个字符，按 UTF-8 编码最多 72 字节。内测没有邮件和短信找回，请在密码管理器中保存
- 用非实名的用户名和昵称。账号、昵称和签名由东京项目托管，修改资料后在另一台设备登录或重新打开应用即可读取
- 旧版手机号账号与云端账号相互独立

## 厨房云同步

1.6.0 起，进入「我的 → 厨房云同步」。首次开启时每台设备、每个账号分别选择。未开启时沿用原来的访客厨房。

- 「合并本机并开启」复制当前访客收藏、私房菜、口味和下厨记录，和云端合并。初装的示例记录不会上传
- 「只从云端开始」适合新手机或共用设备。原有访客数据不参与导入，退出登录后仍可使用
- 「暂停同步」期间改动保存在当前账号的本机缓存里。点「恢复同步」后重新合并。点击「立即同步」可主动读取另一端的更新

### 数据与冲突

账号缓存按用户编号隔离，原来的四个访客存储键不参与云端写入。退出账号时回到访客厨房。未联网且无法核对会话时沿用访客模式。编辑访客内容不会改变已经开启同步的账号副本。

按上次同步结果、当前设备、最新云端三份数据判断改动。收藏和忌口同步新增、取消。下厨记录按编号去重，旧记录按内容与出现次数合并。私房菜按编号合并，双方都修改时保留两个版本，修改和删除并存时保留修改。口味按每个维度合并，双方都改同一项时等待用户选择，其他未冲突的选项照常保留。

内置菜及其本机编辑、自选照片、视频文件、预算、地区、冰箱和菜单不上传。合并操作不删除访客原件。启用同步后，删除私房菜或恢复内置菜谱会影响同一账号的其他设备。

### 容量与部署

[数据库脚本](../supabase/migrations/20261213070600_kitchen_sync.sql) 在东京项目建立 kitchen_sync 表，使用 [Supabase 行级安全策略](https://supabase.com/docs/guides/database/postgres/row-level-security) 限定每个账号只读写本人一行。部署到新项目时在 SQL Editor 执行一次，已有表勿重复执行。

每个账号只保留一份当前数据，数据库按 JSONB 文本大小限制为 256 KiB。达到上限后停止上传，本机数据仍保留。云端版本未变时不下载正文，内容未变时不上传。多个连续修改合并为一次写入，修改过的内容以完整厨房快照上传。登录、联网、手动同步和间隔两分钟以上的前台恢复会检查版本，不进行定时轮询。写入时核对版本，发生竞争最多尝试三轮。

[免费额度](https://supabase.com/pricing) 由整个项目共享，需在控制台 Usage 查看数据库容量和出站流量。没有开通付费资源。仅有本机副本的改动在清除应用数据或卸载后无法恢复，换机前请在旧设备上确认已同步。

## 注册和登录

[登录服务](../frontend/scripts/services/cloud_account.js) 和 [注册函数](../supabase/functions/register-username/index.ts) 用相同的字符编码规则把用户名转换为以 `@dishpoise.invalid` 结尾的内部标识。标识可还原成用户名，不投递邮件。注册函数用平台提供的服务端权限创建账号。客户端只带项目网址和 [publishable key](https://supabase.com/docs/guides/api/api-keys)，登录、续期、更新资料和退出由 Supabase Auth 处理。

Android 通过 SecureStorage 和系统密钥库保存加密会话，浏览器使用当前标签页的 sessionStorage。退出登录只结束当前设备的会话。启动时向服务端核对已有会话，离线时可继续使用访客功能，恢复网络后重试核对。App 不保存登录密码。

## 维护与验证

- [项目控制台](https://supabase.com/dashboard/project/bnhxopdzwpsdybhayqbt) 的 Authentication → Users 可管理内测用户。Edge Functions → register-username 对应仓库内的注册函数。函数使用 [publishable 身份模式](https://supabase.com/docs/guides/functions/auth)，部署时关闭旧版 Verify JWT 检查。管理员密钥仅由云端提供
- [免费方案](https://supabase.com/pricing) 有用量和闲置限制。注册频率限制为单个函数实例内每个来源每分钟 12 次，实例重启时计数清空。扩大测试前需复核用量和限流
- 官方 SDK 随 App 打包。升级依赖后将 `node_modules/@supabase/supabase-js/dist/umd/supabase.js` 更新到 `frontend/libs/supabase.min.js`，一并更新许可证和页面版本
- 运行 `npm test` 和 `npm run test:mobile` 验证字符转换、旧版迁移、离线状态、重名提示和请求重试，测试不创建真实账号
- 运行 `node scripts/verify_account_network.js` 或在 GitHub Actions 手动运行「项目检查」，验证登录服务和注册跨域预检，不发送登录凭据
- 真机上分别用 Wi-Fi 和移动数据点「测试连接」，再用一端注册、另一端登录，核对昵称和签名。一端退出后，另一端仍能重新打开应用恢复会话。单次测速只反映当前线路

## 旧版本地联调

保留原 MySQL 接口供旧版客户端回归测试。新版不依赖 MySQL，也不会自动上传旧数据。要在本机运行旧服务，可使用以下命令。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run db:start
.\.venv\Scripts\python.exe -B scripts/verify_accounts.py
$env:DISHPOISE_LEGACY_MYSQL = "1"
$env:DISHPOISE_PORT = "18081"
.\.venv\Scripts\python.exe -B scripts/dev_server.py
```

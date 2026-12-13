# Pocket — T3 Code 安卓远程控制端

Pocket 是一个可安装到 Android 主屏幕的客户端，也提供原生 Android APK。它通过自建 WebSocket 中继和电脑端代理连接 T3 Code，不使用 T3 Connect。

## 交付内容

- `release/Pocket-Android-debug.apk`：可直接侧载安装的 Android APK（debug 签名）。
- `docker-compose.yml`、`Caddyfile`、`relay/`：公网 HTTPS/WSS 网站与中继服务。
- `desktop-agent/`：运行在电脑上的 T3 CLI 与文件访问代理。
- `pocket/`：React 客户端和 Android Studio 工程源代码。

## 公网部署

1. 准备一台有公网 IP 的 Linux Docker 主机，把域名 A/AAAA 记录指向该主机，并开放 TCP 80、443。
2. 将 `.env.example` 复制为 `.env`，填入域名和随机配对密钥（至少 24 个字符）。
3. 在仓库根目录执行：

   ```sh
   docker compose up -d --build
   ```

4. 手机安装 APK，打开后填写 `wss://你的域名`、配对房间和配对密钥。

也可以直接用 Android Chrome 打开 `https://你的域名`，从菜单安装 PWA。

## 私有 GHCR 镜像与雨云

推送到 `master` 或 `main` 后，GitHub Actions 构建并发布以下镜像。首次发布的 GHCR 包默认为私有；部署前请在 GitHub 的 Packages 设置中确认可见性。除了 `latest`，每次发布也带有对应的提交 SHA 标签。

| 用途 | 镜像 | 容器端口 |
| --- | --- | --- |
| 安卓 APK 与电脑端连接 | `ghcr.io/sorenwht/pocket-t3-remote-relay:latest` | `8080` |
| 可选：网页版 / PWA | `ghcr.io/sorenwht/pocket-t3-remote-web:latest` | `80` |

1. 若雨云云应用支持第三方私有镜像仓库凭据，将仓库设为 `ghcr.io`，用户名填 `sorenwht`，密码使用另建的 GitHub classic PAT，权限只需 `read:packages`，且该账号须有包的读取权限。拉取凭据不能填在应用运行环境变量里。若控制台没有私有仓库认证入口，可改用雨云云服务器，在 Docker 主机上登录 GHCR 后拉取，不必公开镜像。
2. 只使用安卓 APK 时，仅部署 relay。设置 `PORT=8080` 和随机 `PAIRING_SECRET`，通过支持 WebSocket 升级的 HTTPS 入口转发到容器 `8080`。电脑端和手机都填写 `wss://你的域名`，使用同一房间和配对密钥。
3. 若还需要网页，在与 relay 内网互通的网络中部署 web，设置 `RELAY_HOST` 为 relay 服务的内网主机名（不要含协议或端口），将 HTTPS 入口指向 web 的 `80` 端口。web 会把 `/relay` 转发给中继，此时无需单独对公网开放 relay。

## 电脑端连接

电脑需要 Node.js 22+，并已安装、登录 T3 Code CLI，且 `t3` 在命令行可用。打开 `desktop-agent` 文件夹运行 `npm install`，再设置环境变量并启动：

```powershell
$env:POCKET_RELAY_URL = 'wss://你的域名'
$env:POCKET_ROOM = 'my-workstation'
$env:POCKET_PAIRING_SECRET = '与服务端 .env 相同的配对密钥'
$env:POCKET_ROOTS = 'C:\Users\me\src\project-a;C:\Users\me\src\project-b'
npm start
```

`POCKET_ROOTS` 是手机端项目列表和文件读写白名单。新对话在当前选中的目录中创建。每台电脑使用不同房间名；当前版本使用一个服务端共享配对密钥，获得密钥和房间名的人可以向该电脑代理发送请求。中继通过 TLS 转发，不保存消息或项目文件；尚未实现应用层端到端加密。

## Android 工程构建

APK 已在 `release/Pocket-Android-debug.apk`。要从源码重建，需要 JDK 21、Android SDK API 35 和 Gradle 8.9 或兼容版本：

```powershell
cd pocket
npm ci
npm run build
npx cap sync android
$env:ANDROID_HOME = 'C:\Android\Sdk'
$env:JAVA_HOME = 'C:\Path\To\JDK-21'
gradle -p android assembleDebug
```

产物会生成在 `pocket/android/app/build/outputs/apk/debug/app-debug.apk`。此 APK 用于测试和侧载；发布到 Google Play 需要配置正式 release 签名。

## T3 CLI 适配范围

电脑代理使用 `t3 thread list --json`、`t3 thread show <id> --json`、`t3 thread send <id> <text> --wait --json` 和 `t3 thread start <project> <prompt> --title <title> --json`。T3 CLI 版本若输出字段不同，可调整 `desktop-agent/agent.mjs`。文件限制在 `POCKET_ROOTS` 目录中，单文件最大 8 MiB。

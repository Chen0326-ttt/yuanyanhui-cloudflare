# 云端部署说明

当前 CMS 支持两种云端存储模式：有持久磁盘时写入 `/data`；完全不付费时使用 Render 免费 Web Service，把内容和上传图片保存到 GitHub 独立数据分支 `cms-data`。

## 免费方案：Render Free + GitHub 数据分支

不需要购买 VPS 或 Render 磁盘。免费实例闲置后会休眠，首次访问可能需要等待几十秒；内容和图片保存在 GitHub 的 `cms-data` 分支，不随实例重启丢失。

需要设置：

- `GITHUB_REPO=Chen0326-ttt/-`
- `GITHUB_BRANCH=main`（代码部署分支）
- `GITHUB_DATA_BRANCH=cms-data`（内容与上传图片保存分支）
- `GITHUB_STORAGE_DIR=storage`
- `GITHUB_TOKEN`：GitHub Fine-grained token，只授权该仓库，权限 `Contents: Read and write`
- `ADMIN_USERNAME=admin`
- `ADMIN_PASSWORD=至少10位的后台登录强密码`

服务启动后会自动创建 `cms-data` 分支，并初始化 `storage/content.json`、`storage/credentials.json`。后台发布新闻、修改页面、上传图片都会提交到 `cms-data` 分支，不会触发 `main` 分支的重新部署。

Render 手动配置时选择 Docker、Free、Singapore，Root Directory 留空，Health Check Path 填 `/api/health`。不要添加磁盘，也不需要 `DATA_DIR`。

注意：Render 免费实例会休眠，GitHub Token 过期后需要更新环境变量；GitHub 仓库为公开仓库时，`cms-data` 分支中的内容和图片也是公开的，但管理员密码只保存加盐哈希，不保存明文。

## 方案一：Render（推荐，操作最少）

1. 把本项目目录上传到一个 GitHub 仓库。推荐只上传 `源研汇CMS` 里的程序文件；不要上传 `runtime/node.exe`。`Dockerfile` 和 `.dockerignore` 已处理运行环境。
2. 登录 <https://dashboard.render.com/>，选择 **New → Blueprint**。
3. 连接 GitHub 仓库。Render 会读取根目录的 `render.yaml`。
4. 在环境变量中填写 `ADMIN_PASSWORD`，设置一个至少 10 位的强密码。初始管理员用户名为 `admin`。
5. 确认套餐为 Starter 或更高，磁盘为 1GB，挂载到 `/data`。免费实例没有持久磁盘，不适用于当前 CMS。
6. 点击 **Apply / Deploy**。部署成功后 Render 会提供类似 `https://yuanyanhui-cms.onrender.com/` 的 HTTPS 地址。
7. 官网首页为 `/`，后台为 `/admin`。
8. 在 Render 的 Custom Domains 中添加自己的域名，并按提示配置 DNS。

Render Blueprint 已包含：新加坡区域、Docker 运行、`/api/health` 健康检查、1GB 持久磁盘。

## 方案二：Railway

1. 把 `源研汇CMS` 上传到 GitHub。
2. 登录 <https://railway.app/>，选择 **New Project → Deploy from GitHub repo**。
3. Railway 会识别 `Dockerfile` 和 `railway.toml`。
4. 在服务的 Volumes 中添加一个 Volume，挂载路径填写 `/data`。
5. 环境变量添加：
   - `DATA_DIR=/data`
   - `HOST=0.0.0.0`
   - `ADMIN_USERNAME=admin`
   - `ADMIN_PASSWORD=至少10位的强密码`
6. 在 Settings → Networking 中点击 Generate Domain，生成 HTTPS 地址。
7. 后台地址为 `https://你的Railway域名/admin`。

Railway 按实际用量计费。没有挂载 `/data` 卷时，重新部署会丢失后台内容与上传图片，请务必配置 Volume。

## 方案三：自己的 VPS（Windows 或 Linux）

### Windows VPS

直接上传整个文件夹，双击 `启动后台.cmd`。它使用项目内置的 `runtime/node.exe`，无需安装 Node.js。

正式对公网开放时建议用 Caddy/Nginx 反向代理并启用 HTTPS，不要直接公开 8787 端口。

### Linux VPS

安装 Node.js 18 以上版本，或直接使用 Docker：

```bash
docker compose up -d --build
```

容器会把 `./data` 挂载到 `/data`。首次启动时，如果数据目录为空，会自动复制 `seed-content.json`。

## 持久化内容

云端持久目录 `/data` 中包含：

- `content.json`：页面、模块、新闻草稿和已发布版本。
- `credentials.json`：管理员密码哈希。
- `uploads/`：后台封面上传的图片。

升级程序镜像不会删除 `/data`。备份时复制整个持久磁盘即可。

## 首次部署检查

1. 打开 `/api/health`，应返回 `{"ok":true}`。
2. 打开 `/admin`，使用环境变量中设置的用户名和密码登录。
3. 修改后台密码，发布一条测试新闻，刷新官网确认内容出现。
4. 重启/重新部署服务，确认刚发布的新闻仍然存在，以验证持久磁盘工作正常。
5. 配置域名后，检查 HTTPS 证书与后台登录是否正常。

## 注意

- `ADMIN_PASSWORD` 只在首次创建 `credentials.json` 时使用；之后修改密码请在后台完成。
- 如果忘记密码，可删除持久磁盘内 `credentials.json`，重新部署后按环境变量重新生成。
- 联系表单目前仍是前端原型，正式上线前需要接入实际邮件或表单服务。

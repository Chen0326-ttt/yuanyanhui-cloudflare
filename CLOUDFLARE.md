# Cloudflare 免费部署（无需绑定银行卡）

本项目已包含 Cloudflare Pages 版本：官网与后台静态页面放在 `public/`，`/api/*` 由 `functions/api/[[path]].js` 提供，数据、新闻、密码哈希和上传图片保存在 Cloudflare Workers KV 免费额度内。

## 免费额度

- Cloudflare Pages：静态请求免费，自动 HTTPS，提供 `*.pages.dev` 免费域名。
- Pages Functions：免费套餐包含每日请求额度，足够企业官网和单人后台使用。
- Workers KV：免费存储额度 1GB、每日读取 100,000 次、写入 1,000 次；普通企业官网内容量远低于这些限制。
- 不使用 Render、不需要信用卡、不需要购买 VPS。

Cloudflare 的免费额度与政策可能调整，最终以控制台显示为准。

## 第一步：把 Cloudflare 部署源码上传 GitHub

使用桌面上的 `源研汇CMS-Cloudflare免费部署.zip`，解压后上传到一个 GitHub 仓库。建议新建一个仓库，例如 `yuanyanhui-cloudflare`，也可以使用已有仓库。

上传后仓库根目录必须能直接看到：

- `functions` 文件夹，其中包含 `api/[[path]].js`、`api/seed.js`
- `public` 文件夹，其中包含 `index.html`、`admin.html`、`_redirects`、`_routes.json`、`assets` 等
- `package.json`、`seed-content.json`、`CLOUDFLARE.md`

不要只上传 ZIP 压缩包。

## 第二步：创建 Cloudflare Pages 项目

1. 登录 <https://dash.cloudflare.com/>。
2. 左侧进入 **Workers & Pages**。
3. 点击 **Create / 创建**，选择 **Pages** 标签页。
4. 选择 **Connect to Git / 连接到 Git**。
5. 授权 GitHub，只选择刚上传的仓库。
6. 项目名称填写 `yuanyanhui-cms`。
7. Production branch 选择 `main`。
8. Framework preset 选择 `None`。
9. Build command 留空。
10. Build output directory 填 `public`。
11. 点击 **Save and Deploy**。

第一次部署可能先显示缺少 KV 绑定；这是正常的，下一步绑定后重新部署即可。

## 第三步：创建并绑定 KV

1. 在 Cloudflare 左侧进入 **Storage & Databases → KV**。
2. 点击 **Create a namespace**，名称填写 `yuanyanhui-cms`。
3. 回到 **Workers & Pages → yuanyanhui-cms → Settings → Bindings**。
4. 点击 **Add → KV namespace**。
5. Variable name 必须填写 `CMS_KV`，大小写完全一致。
6. KV namespace 选择刚创建的 `yuanyanhui-cms`。
7. 同时添加到 Production 和 Preview 环境。

## 第四步：设置后台初始账号

进入 Pages 项目 **Settings → Variables and Secrets**，添加：

| 变量 | 值 |
|---|---|
| `ADMIN_USERNAME` | `admin` |
| `ADMIN_PASSWORD` | 自己设置的至少 10 位强密码 |
| `SESSION_SECRET` | 可选，建议填写一串 32 位以上随机字符 |

`ADMIN_PASSWORD` 只用于第一次初始化 KV 中的管理员密码哈希。之后可在后台修改密码。

## 第五步：重新部署并验证

1. 进入 **Deployments**，点击最近一次部署右侧菜单，选择 **Retry deployment**；也可以在 GitHub 重新提交一个空改动触发部署。
2. 部署完成后打开 `https://项目名.pages.dev/api/health`，应看到：

```json
{"ok":true,"service":"yuanyanhui-cms","storage":"cloudflare-kv"}
```

3. 打开 `https://项目名.pages.dev/admin`。
4. 使用 `ADMIN_USERNAME` 和 `ADMIN_PASSWORD` 登录。
5. 修改后台密码，发布一篇测试新闻并刷新 `/news` 验证。
6. 再次部署后确认新闻仍存在，说明 KV 持久化正常。

## 自定义域名

在 Pages 项目 **Custom domains** 中添加自己的域名。域名 DNS 托管在 Cloudflare 时通常会自动配置；域名在其他服务商时，按页面提示添加 CNAME。

## 数据保存说明

KV 中保存：

- `content.json`：页面、草稿、已发布版本和新闻。
- `credentials.json`：管理员加盐密码哈希，不保存明文。
- `settings.json`：会话签名密钥。
- `uploads/<uuid>`：后台上传图片的二进制数据。

上传图片接口返回 `/api/uploads/...`，由 Pages Function 从 KV 读取。

## 注意

- Cloudflare Pages 免费构建与 Functions 有每日额度，超过后可能限流；可在控制台查看用量。
- KV 是全球分布式缓存，写入后其他地区可能有短暂同步延迟。
- 当前是单管理员 CMS，适合企业官网；若多人同时编辑，建议后续迁移到 D1 数据库。
- 联系表单仍是前端原型，正式上线前需接入邮件或表单服务。

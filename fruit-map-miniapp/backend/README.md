# fruit-map-miniapp 后端

这是水果产地小程序的本地后端，使用 Node.js 原生 `http` 模块实现，无需安装第三方依赖。

## 一键脚本

项目根目录已经附带了几个 Windows 启动脚本：

```txt
start-backend.bat
stop-backend.bat
backend-status.bat
```

直接双击即可：

- `start-backend.bat`：启动后端
- `stop-backend.bat`：停止后端
- `backend-status.bat`：查看后端是否正在运行

## 启动

```bash
cd backend
copy .env.example .env
# 编辑 .env，填入微信公众平台的小程序 AppSecret
npm start
```

启动后默认地址：

```txt
http://127.0.0.1:3000
```

微信开发者工具本地调试时，需要勾选：详情 -> 本地设置 -> 不校验合法域名、web-view、TLS 版本以及 HTTPS 证书。

## 微信真实登录流程

小程序前端：

1. `wx.login()` 获取临时 `code`
2. 请求 `POST /auth/wechat/login`
3. 后端调用微信 `jscode2session` 换取 `openid/session_key`
4. 后端生成业务 `token/sessionToken`
5. 未绑定手机号时，小程序进入绑定页
6. `open-type="getPhoneNumber"` 获取手机号授权 `code`
7. 请求 `POST /auth/wechat/bind-phone`
8. 后端调用微信 `wxa/business/getuserphonenumber` 换取手机号并绑定用户

## 主要接口

```txt
GET  /health
POST /auth/wechat/login
POST /auth/wechat/bind-phone
GET  /me
PATCH /me/role
GET  /origins
POST /origins
GET  /origins/:id
GET  /videos
POST /videos
GET  /messages
GET  /messages/:id
POST /messages/:id/send
GET  /orders
```

需要登录的接口使用：

```txt
Authorization: Bearer <token>
```

## 数据存储

本地数据保存在：

```txt
backend/data/db.json
```

第一次启动会从小程序的 `data/origins.js`、`data/videos.js`、`data/messages.js` 初始化数据。

const http = require('http')
const https = require('https')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { URL } = require('url')

loadEnv(path.join(__dirname, '.env'))

const mockOrigins = require('../data/origins')
const mockVideos = require('../data/videos')
const mockMessages = require('../data/messages')
const mockUser = require('../data/user')
const projectConfig = require('../project.config.json')

const PORT = Number(process.env.PORT || 3000)
const WECHAT_APPID = process.env.WECHAT_APPID || projectConfig.appid
const WECHAT_APP_SECRET = process.env.WECHAT_APP_SECRET || ''
const DB_PATH = path.join(__dirname, 'data', 'db.json')
const REQUEST_LOG_PATH = path.join(__dirname, 'request.log')
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads')

let accessTokenCache = { token: '', expiresAt: 0 }

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/)
  lines.forEach((line) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return
    const index = trimmed.indexOf('=')
    if (index === -1) return
    const key = trimmed.slice(0, index).trim()
    const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, '')
    if (!process.env[key]) process.env[key] = value
  })
}

function nowIso() {
  return new Date().toISOString()
}

function createToken() {
  return crypto.randomBytes(32).toString('hex')
}

function ensureDb() {
  if (fs.existsSync(DB_PATH)) return
  const initialDb = {
    users: {},
    sessions: {},
    origins: mockOrigins,
    videos: mockVideos,
    conversations: mockMessages,
    orders: [
      { id: 'o001', title: '赣南信丰脐橙 10 吨', status: '待付款', amount: 92000, origin: '赣南信丰脐橙基地', createdAt: nowIso() },
      { id: 'o002', title: '洛川苹果礼盒 500 箱', status: '待发货', amount: 38500, origin: '陕西洛川苹果合作社', createdAt: nowIso() },
      { id: 'o003', title: '宾川阳光玫瑰 2 吨', status: '待收货', amount: 52800, origin: '云南宾川阳光玫瑰基地', createdAt: nowIso() }
    ],
    favorites: [],
    profileFallback: mockUser
  }
  writeDb(initialDb)
}

function readDb() {
  ensureDb()
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'))
}

function writeDb(db) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8')
}

function logRequest(req, statusCode, message) {
  const line = '[' + nowIso() + '] ' + req.method + ' ' + req.url + ' -> ' + statusCode + ' ' + (message || '') + '\n'
  fs.appendFileSync(REQUEST_LOG_PATH, line, 'utf8')
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization'
  })
  res.end(JSON.stringify(payload))
}

function getPublicBaseUrl(req) {
  const proto = req.headers['x-forwarded-proto'] || 'http'
  const host = req.headers.host || `127.0.0.1:${PORT}`
  return `${proto}://${host}`
}

function sendFile(res, filePath) {
  if (!fs.existsSync(filePath)) {
    fail(res, 404, '文件不存在')
    return
  }
  const ext = path.extname(filePath).toLowerCase()
  const contentTypes = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp'
  }
  res.writeHead(200, {
    'Content-Type': contentTypes[ext] || 'application/octet-stream',
    'Cache-Control': 'public, max-age=31536000'
  })
  fs.createReadStream(filePath).pipe(res)
}

function ok(res, data, message = 'ok') {
  sendJson(res, 200, { code: 0, message, data })
}

function fail(res, statusCode, message, code = statusCode) {
  sendJson(res, statusCode, { code, message })
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 1024 * 1024 * 10) {
        reject(new Error('请求体过大'))
        req.destroy()
      }
    })
    req.on('end', () => {
      if (!body) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(body))
      } catch (error) {
        reject(new Error('请求 JSON 格式错误'))
      }
    })
    req.on('error', reject)
  })
}

function getBearerToken(req) {
  const authorization = req.headers.authorization || ''
  const match = authorization.match(/^Bearer\s+(.+)$/i)
  return match ? match[1] : ''
}

function getCurrentUser(req, db) {
  const token = getBearerToken(req)
  if (!token || !db.sessions[token]) return null
  const session = db.sessions[token]
  const user = db.users[session.userId]
  if (!user) return null
  return { token, session, user }
}

function requireUser(req, res, db) {
  const current = getCurrentUser(req, db)
  if (!current) {
    fail(res, 401, '请先登录')
    return null
  }
  return current
}

function requestJson(targetUrl, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl)
    const data = body ? JSON.stringify(body) : null
    const req = https.request({
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method,
      headers: data ? {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      } : undefined
    }, (res) => {
      let raw = ''
      res.on('data', (chunk) => { raw += chunk })
      res.on('end', () => {
        try {
          resolve(JSON.parse(raw || '{}'))
        } catch (error) {
          reject(new Error('微信接口返回格式错误'))
        }
      })
    })
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })
}

async function code2Session(code) {
  if (!WECHAT_APP_SECRET) {
    throw new Error('缺少 WECHAT_APP_SECRET，无法调用微信 jscode2session')
  }
  const url = 'https://api.weixin.qq.com/sns/jscode2session'
    + `?appid=${encodeURIComponent(WECHAT_APPID)}`
    + `&secret=${encodeURIComponent(WECHAT_APP_SECRET)}`
    + `&js_code=${encodeURIComponent(code)}`
    + '&grant_type=authorization_code'
  const result = await requestJson(url)
  if (result.errcode) throw new Error(result.errmsg || '微信登录失败')
  return result
}

async function getAccessToken() {
  if (accessTokenCache.token && accessTokenCache.expiresAt > Date.now() + 60 * 1000) {
    return accessTokenCache.token
  }
  if (!WECHAT_APP_SECRET) {
    throw new Error('缺少 WECHAT_APP_SECRET，无法获取微信 access_token')
  }
  const url = 'https://api.weixin.qq.com/cgi-bin/token'
    + '?grant_type=client_credential'
    + `&appid=${encodeURIComponent(WECHAT_APPID)}`
    + `&secret=${encodeURIComponent(WECHAT_APP_SECRET)}`
  const result = await requestJson(url)
  if (result.errcode) throw new Error(result.errmsg || '微信 access_token 获取失败')
  accessTokenCache = {
    token: result.access_token,
    expiresAt: Date.now() + Math.max(1, Number(result.expires_in || 7200) - 300) * 1000
  }
  return accessTokenCache.token
}

async function getPhoneNumber(phoneCode) {
  if (!phoneCode) throw new Error('缺少手机号授权 code')
  const accessToken = await getAccessToken()
  const result = await requestJson(
    `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${encodeURIComponent(accessToken)}`,
    'POST',
    { code: phoneCode }
  )
  if (result.errcode) throw new Error(result.errmsg || '微信手机号获取失败')
  return result.phone_info || {}
}

function publicUser(user) {
  return {
    id: user.id,
    openid: user.openid,
    unionid: user.unionid || '',
    nickname: user.nickname || '微信用户',
    avatarUrl: user.avatarUrl || '',
    avatarText: (user.nickname || '微').slice(0, 1),
    phone: user.phoneMasked || user.phone || '',
    boundPhone: Boolean(user.boundPhone),
    role: user.role || '',
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  }
}

function getUserStats(db, userId) {
  return {
    favoriteCount: (db.favorites || []).filter((item) => item.userId === userId).length,
    publishCount: (db.origins || []).filter((item) => item.ownerId === userId).length
      + (db.videos || []).filter((item) => item.ownerId === userId).length,
    historyCount: (db.history || []).filter((item) => item.userId === userId).length,
    orderCount: (db.orders || []).filter((item) => !item.userId || item.userId === userId).length
  }
}

function publicUserWithStats(user, db) {
  return Object.assign({}, publicUser(user), {
    stats: getUserStats(db, user.id)
  })
}

function ensureUserCollections(db) {
  db.favorites = db.favorites || []
  db.history = db.history || []
  db.orders = db.orders || []
  db.conversations = db.conversations || []
  db.origins = db.origins || []
  db.videos = db.videos || []
}

function maskPhone(phone) {
  return String(phone || '').replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
}

function createId(prefix) {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`
}

async function handleAuthLogin(req, res, db) {
  const body = await readBody(req)
  if (!body.code) {
    fail(res, 400, '缺少微信登录 code')
    return
  }

  const wxSession = await code2Session(body.code)
  const userId = `wx_${wxSession.openid}`
  const existing = db.users[userId]
  const user = existing || {
    id: userId,
    openid: wxSession.openid,
    unionid: wxSession.unionid || '',
    nickname: '微信用户',
    avatarUrl: '',
    phone: '',
    phoneMasked: '',
    boundPhone: false,
    role: '',
    createdAt: nowIso()
  }

  user.sessionKey = wxSession.session_key
  user.unionid = wxSession.unionid || user.unionid || ''
  user.updatedAt = nowIso()
  db.users[userId] = user

  const token = createToken()
  db.sessions[token] = { userId, createdAt: nowIso() }
  writeDb(db)

  ok(res, {
    token,
    sessionToken: token,
    openid: user.openid,
    unionid: user.unionid,
    boundPhone: user.boundPhone,
    user: publicUser(user)
  })
}

async function handleBindPhone(req, res, db) {
  const current = requireUser(req, res, db)
  if (!current) return

  const body = await readBody(req)
  const phoneInfo = await getPhoneNumber(body.phoneCode || body.code)
  const phoneNumber = phoneInfo.phoneNumber || phoneInfo.purePhoneNumber
  if (!phoneNumber) {
    fail(res, 400, '微信未返回手机号')
    return
  }

  current.user.phone = phoneNumber
  current.user.phoneMasked = maskPhone(phoneNumber)
  current.user.boundPhone = true
  current.user.updatedAt = nowIso()
  writeDb(db)

  ok(res, {
    token: current.token,
    user: publicUser(current.user)
  })
}

async function handleUploadImage(req, res, db) {
  const current = requireUser(req, res, db)
  if (!current) return

  const body = await readBody(req)
  const rawData = String(body.data || '').replace(/^data:image\/\w+;base64,/, '')
  if (!rawData) {
    fail(res, 400, '缺少图片数据')
    return
  }

  const extFromType = String(body.fileType || '').split('/')[1]
  const extFromName = path.extname(String(body.fileName || '')).replace('.', '')
  const ext = (extFromType || extFromName || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
    fail(res, 400, '图片格式不支持')
    return
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
  const fileName = `${current.user.id}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`
  const filePath = path.join(UPLOAD_DIR, fileName)
  fs.writeFileSync(filePath, Buffer.from(rawData, 'base64'))
  ok(res, {
    url: `${getPublicBaseUrl(req)}/uploads/${fileName}`,
    path: `/uploads/${fileName}`
  }, 'uploaded')
}

async function handleStartMessage(req, res, db) {
  const current = requireUser(req, res, db)
  if (!current) return

  const body = await readBody(req)
  const origin = body.originId ? db.origins.find((item) => item.id === body.originId) : null
  const title = body.title || (origin ? `${origin.name}供应商` : '供应商沟通')
  const existing = db.conversations.find((item) => (
    item.originId === body.originId
    && item.userId === current.user.id
  ))

  if (existing) {
    ok(res, existing)
    return
  }

  const conversation = {
    id: createId('msg'),
    userId: current.user.id,
    supplierId: origin ? origin.ownerId || '' : '',
    originId: body.originId || '',
    role: body.role || 'supplier',
    title,
    avatarText: title.slice(0, 1),
    fruit: origin ? origin.fruit : body.fruit || '',
    origin: origin ? origin.name : body.origin || '',
    lastMessage: body.message || '您好，我想咨询一下这个产地。',
    time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    unread: 0,
    messages: [
      {
        from: 'me',
        text: body.message || '您好，我想咨询一下这个产地。',
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      }
    ],
    createdAt: nowIso(),
    updatedAt: nowIso()
  }
  db.conversations.unshift(conversation)
  writeDb(db)
  ok(res, conversation, 'created')
}

function getFeatureData(type, current, db) {
  const userId = current.user.id
  if (type === 'posts') {
    const origins = db.origins
      .filter((item) => item.ownerId === userId)
      .map((item) => ({ title: item.name, desc: `${item.region || ''} ${item.currentYield || ''}`, meta: item.fruit || '产地' }))
    const videos = db.videos
      .filter((item) => item.ownerId === userId)
      .map((item) => ({ title: item.title, desc: item.origin || '', meta: `${item.views || 0} 浏览` }))
    return origins.concat(videos)
  }
  if (type === 'favorites') {
    return (db.favorites || []).filter((item) => item.userId === userId)
  }
  if (type === 'history') {
    return (db.history || []).filter((item) => item.userId === userId)
  }
  if (type === 'orders') {
    return (db.orders || []).filter((item) => !item.userId || item.userId === userId)
      .map((item) => ({ title: item.title, desc: item.origin || '', meta: `${item.status || '订单'} · ¥${Number(item.amount || 0) / 100}` }))
  }
  if (type === 'inquiry') {
    return db.conversations
      .filter((item) => item.supplierId === userId || item.userId === userId)
      .map((item) => ({ title: item.title, desc: item.lastMessage, meta: item.time }))
  }
  if (type === 'supplyData') {
    return [
      { title: '我的产地', desc: `已发布 ${(db.origins || []).filter((item) => item.ownerId === userId).length} 个产地`, meta: '实时' },
      { title: '我的视频', desc: `已发布 ${(db.videos || []).filter((item) => item.ownerId === userId).length} 条推广视频`, meta: '实时' },
      { title: '咨询会话', desc: `累计 ${(db.conversations || []).filter((item) => item.supplierId === userId || item.userId === userId).length} 条沟通`, meta: '实时' }
    ]
  }
  return []
}

async function route(req, res) {
  console.log('[' + nowIso() + '] ' + req.method + ' ' + req.url)
  logRequest(req, 0, 'received')
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {})
    return
  }

  const parsed = new URL(req.url, `http://${req.headers.host}`)
  const pathname = decodeURIComponent(parsed.pathname)
  const db = readDb()
  ensureUserCollections(db)

  try {
    if (req.method === 'GET' && pathname.startsWith('/uploads/')) {
      const fileName = path.basename(pathname)
      sendFile(res, path.join(UPLOAD_DIR, fileName))
      return
    }

    if (req.method === 'GET' && pathname === '/health') {
      ok(res, { status: 'healthy', appid: WECHAT_APPID, time: nowIso() })
      return
    }

    if (req.method === 'POST' && pathname === '/auth/wechat/login') {
      await handleAuthLogin(req, res, db)
      return
    }

    if (req.method === 'POST' && pathname === '/auth/wechat/bind-phone') {
      await handleBindPhone(req, res, db)
      return
    }

    if (req.method === 'POST' && pathname === '/uploads/image') {
      await handleUploadImage(req, res, db)
      return
    }

    if (req.method === 'GET' && pathname === '/me') {
      const current = requireUser(req, res, db)
      if (!current) return
      ok(res, { user: publicUserWithStats(current.user, db) })
      return
    }

    if (req.method === 'PATCH' && pathname === '/me/role') {
      const current = requireUser(req, res, db)
      if (!current) return
      const body = await readBody(req)
      if (!['supplier', 'buyer', 'both'].includes(body.role)) {
        fail(res, 400, '身份类型无效')
        return
      }
      current.user.role = body.role
      current.user.updatedAt = nowIso()
      writeDb(db)
      ok(res, { user: publicUserWithStats(current.user, db) })
      return
    }

    if (req.method === 'GET' && pathname === '/feature') {
      const current = requireUser(req, res, db)
      if (!current) return
      ok(res, getFeatureData(parsed.searchParams.get('type') || 'orders', current, db))
      return
    }

    if (req.method === 'GET' && pathname === '/origins') {
      const fruit = parsed.searchParams.get('fruit')
      const list = fruit && fruit !== '全部'
        ? db.origins.filter((item) => item.fruit === fruit)
        : db.origins
      ok(res, list)
      return
    }

    if (req.method === 'POST' && pathname === '/origins') {
      const current = requireUser(req, res, db)
      if (!current) return
      const body = await readBody(req)
      const origin = Object.assign({}, body, {
        id: createId('origin'),
        latitude: Number(body.latitude),
        longitude: Number(body.longitude),
        videos: body.videos || [],
        isCustom: true,
        ownerId: current.user.id,
        createdAt: nowIso(),
        updatedAt: nowIso()
      })
      db.origins.push(origin)
      writeDb(db)
      ok(res, origin, 'created')
      return
    }

    const originMatch = pathname.match(/^\/origins\/([^/]+)$/)
    if (req.method === 'GET' && originMatch) {
      const origin = db.origins.find((item) => item.id === originMatch[1])
      if (!origin) {
        fail(res, 404, '产地不存在')
        return
      }
      ok(res, origin)
      return
    }

    const historyMatch = pathname.match(/^\/origins\/([^/]+)\/history$/)
    if (req.method === 'POST' && historyMatch) {
      const current = requireUser(req, res, db)
      if (!current) return
      const origin = db.origins.find((item) => item.id === historyMatch[1])
      if (!origin) {
        fail(res, 404, '产地不存在')
        return
      }
      db.history = (db.history || []).filter((item) => !(item.userId === current.user.id && item.id === origin.id))
      db.history.unshift({
        userId: current.user.id,
        id: origin.id,
        title: origin.name,
        desc: origin.region || '',
        meta: new Date().toLocaleString('zh-CN')
      })
      writeDb(db)
      ok(res, { saved: true })
      return
    }

    if (req.method === 'GET' && pathname === '/videos') {
      const fruit = parsed.searchParams.get('fruit')
      const list = fruit && fruit !== '全部'
        ? db.videos.filter((item) => item.fruit === fruit)
        : db.videos
      ok(res, list)
      return
    }

    if (req.method === 'POST' && pathname === '/videos') {
      const current = requireUser(req, res, db)
      if (!current) return
      const body = await readBody(req)
      const video = Object.assign({}, body, {
        id: createId('video'),
        author: body.author || current.user.nickname || '供应商',
        views: body.views || '0',
        likes: body.likes || 0,
        ownerId: current.user.id,
        createdAt: nowIso(),
        updatedAt: nowIso()
      })
      db.videos.unshift(video)
      writeDb(db)
      ok(res, video, 'created')
      return
    }

    if (req.method === 'GET' && pathname === '/messages') {
      const current = requireUser(req, res, db)
      if (!current) return
      const conversations = db.conversations.filter((item) => !item.userId || item.userId === current.user.id || item.supplierId === current.user.id)
      ok(res, conversations)
      return
    }

    if (req.method === 'POST' && pathname === '/messages/start') {
      await handleStartMessage(req, res, db)
      return
    }

    const messageMatch = pathname.match(/^\/messages\/([^/]+)$/)
    if (req.method === 'GET' && messageMatch) {
      const current = requireUser(req, res, db)
      if (!current) return
      const conversation = db.conversations.find((item) => item.id === messageMatch[1])
      if (!conversation) {
        fail(res, 404, '会话不存在')
        return
      }
      ok(res, conversation)
      return
    }

    const sendMatch = pathname.match(/^\/messages\/([^/]+)\/send$/)
    if (req.method === 'POST' && sendMatch) {
      const current = requireUser(req, res, db)
      if (!current) return
      const body = await readBody(req)
      const conversation = db.conversations.find((item) => item.id === sendMatch[1])
      if (!conversation) {
        fail(res, 404, '会话不存在')
        return
      }
      if (!body.text) {
        fail(res, 400, '消息内容不能为空')
        return
      }
      const message = { from: 'me', text: String(body.text), time: body.time || new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) }
      conversation.messages.push(message)
      conversation.lastMessage = message.text
      conversation.time = message.time
      conversation.unread = 0
      writeDb(db)
      ok(res, { conversation, message })
      return
    }

    if (req.method === 'GET' && pathname === '/orders') {
      const current = requireUser(req, res, db)
      if (!current) return
      ok(res, db.orders)
      return
    }
    logRequest(req, 404, '接口不存在')
    fail(res, 404, '接口不存在')
  } catch (error) {
    console.error('[' + nowIso() + '] ' + req.method + ' ' + req.url + ' ERROR', error)
    logRequest(req, 500, error.message || '服务器错误')
    fail(res, 500, error.message || '服务器错误')
  }
}

ensureDb()
http.createServer(route).listen(PORT, () => {
  console.log(`fruit-map backend listening on http://127.0.0.1:${PORT}`)
  console.log(`wechat appid: ${WECHAT_APPID}`)
})

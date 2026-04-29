function getBaseUrl() {
  const app = getApp()
  return (app.globalData && app.globalData.apiBaseUrl) || ''
}

function getToken() {
  const authUser = wx.getStorageSync('authUser') || {}
  return authUser.token || authUser.sessionToken || ''
}

function request(options) {
  const baseUrl = getBaseUrl()
  if (!baseUrl) return Promise.reject(new Error('未配置后端地址'))

  return new Promise((resolve, reject) => {
    wx.request({
      url: baseUrl + options.url,
      method: options.method || 'GET',
      data: options.data || {},
      header: Object.assign({
        'content-type': 'application/json',
        Authorization: getToken() ? `Bearer ${getToken()}` : ''
      }, options.header || {}),
      success: (res) => {
        const body = res.data || {}
        if (res.statusCode >= 200 && res.statusCode < 300 && body.code === 0) {
          resolve(body.data)
          return
        }
        reject(new Error(body.message || '请求失败'))
      },
      fail: () => reject(new Error('后端服务不可用'))
    })
  })
}

module.exports = {
  request,
  getMe() {
    return request({ url: '/me' })
  },
  uploadImage(data) {
    return request({ url: '/uploads/image', method: 'POST', data })
  },
  getOrigins(query) {
    const fruit = query && query.fruit ? `?fruit=${encodeURIComponent(query.fruit)}` : ''
    return request({ url: `/origins${fruit}` })
  },
  createOrigin(data) {
    return request({ url: '/origins', method: 'POST', data })
  },
  getOrigin(id) {
    return request({ url: `/origins/${encodeURIComponent(id)}` })
  },
  recordOriginHistory(id) {
    return request({ url: `/origins/${encodeURIComponent(id)}/history`, method: 'POST' })
  },
  getVideos(query) {
    const fruit = query && query.fruit ? `?fruit=${encodeURIComponent(query.fruit)}` : ''
    return request({ url: `/videos${fruit}` })
  },
  createVideo(data) {
    return request({ url: '/videos', method: 'POST', data })
  },
  getMessages() {
    return request({ url: '/messages' })
  },
  getMessage(id) {
    return request({ url: `/messages/${encodeURIComponent(id)}` })
  },
  sendMessage(id, text, time) {
    return request({ url: `/messages/${encodeURIComponent(id)}/send`, method: 'POST', data: { text, time } })
  },
  startMessage(data) {
    return request({ url: '/messages/start', method: 'POST', data })
  },
  getFeature(type) {
    return request({ url: `/feature?type=${encodeURIComponent(type)}` })
  },
  updateRole(role) {
    return request({ url: '/me/role', method: 'PATCH', data: { role } })
  }
}

const AUTH_KEY = 'authUser'
const PENDING_WECHAT_KEY = 'pendingWechatUser'

function getApiBaseUrl() {
  const app = getApp()
  return (app.globalData && app.globalData.apiBaseUrl) || ''
}

function requestAuth(path, data, token) {
  const apiBaseUrl = getApiBaseUrl()
  if (!apiBaseUrl) {
    return Promise.reject(new Error('请先在 app.js 里配置真实后端 apiBaseUrl'))
  }

  return new Promise((resolve, reject) => {
    wx.request({
      url: apiBaseUrl + path,
      method: 'POST',
      data,
      header: {
        'content-type': 'application/json',
        Authorization: token ? `Bearer ${token}` : ''
      },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.data) {
          resolve(res.data)
          return
        }
        reject(new Error((res.data && res.data.message) || '手机号绑定失败'))
      },
      fail: () => reject(new Error('网络请求失败，请检查后端域名配置'))
    })
  })
}

Page({
  data: {
    pendingUser: null,
    loading: false
  },

  onLoad() {
    const pendingUser = wx.getStorageSync(PENDING_WECHAT_KEY)
    if (!pendingUser || !pendingUser.sessionToken) {
      wx.showToast({ title: '请先完成微信登录', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 500)
      return
    }
    this.setData({ pendingUser })
  },

  onGetPhoneNumber(event) {
    const pendingUser = this.data.pendingUser || wx.getStorageSync(PENDING_WECHAT_KEY)
    const detail = event.detail || {}

    if (!pendingUser || !pendingUser.sessionToken) {
      wx.showToast({ title: '登录态已失效，请重新登录', icon: 'none' })
      setTimeout(() => wx.redirectTo({ url: '/pages/login/login' }), 500)
      return
    }

    if (!detail.errMsg || detail.errMsg.indexOf('ok') === -1) {
      wx.showToast({ title: '需要授权手机号后才能继续', icon: 'none' })
      return
    }

    this.setData({ loading: true })
    requestAuth('/auth/wechat/bind-phone', {
      phoneCode: detail.code || '',
      encryptedData: detail.encryptedData || '',
      iv: detail.iv || '',
      cloudID: detail.cloudID || ''
    }, pendingUser.sessionToken)
      .then((result) => {
        const data = result.data || result
        const user = data.user || {}
        const authUser = Object.assign({}, pendingUser, {
          token: data.token || pendingUser.sessionToken,
          nickname: user.nickname || pendingUser.nickname || '微信用户',
          avatarUrl: user.avatarUrl || pendingUser.avatarUrl || '',
          avatarText: (user.nickname || pendingUser.nickname || '微').slice(0, 1),
          phone: user.phone || '已绑定',
          boundPhone: true,
          bindTime: Date.now()
        })

        wx.setStorageSync(AUTH_KEY, authUser)
        wx.removeStorageSync(PENDING_WECHAT_KEY)
        wx.showToast({ title: '绑定成功', icon: 'success' })
        setTimeout(() => wx.switchTab({ url: '/pages/profile/profile' }), 500)
      })
      .catch((error) => {
        wx.showModal({
          title: '手机号绑定未完成',
          content: error.message || '请检查后端手机号绑定接口是否可用',
          showCancel: false
        })
      })
      .finally(() => {
        this.setData({ loading: false })
      })
  }
})
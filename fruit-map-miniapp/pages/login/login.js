const AUTH_KEY = 'authUser'
const PENDING_WECHAT_KEY = 'pendingWechatUser'

function getApiBaseUrl() {
  const app = getApp()
  return (app.globalData && app.globalData.apiBaseUrl) || ''
}

function requestAuth(path, data) {
  const apiBaseUrl = getApiBaseUrl()
  if (!apiBaseUrl) {
    return Promise.reject(new Error('请先在 app.js 里配置真实后端 apiBaseUrl'))
  }

  return new Promise((resolve, reject) => {
    wx.request({
      url: apiBaseUrl + path,
      method: 'POST',
      data,
      header: { 'content-type': 'application/json' },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.data) {
          resolve(res.data)
          return
        }
        reject(new Error((res.data && res.data.message) || '服务端登录失败'))
      },
      fail: () => reject(new Error('网络请求失败，请检查后端域名配置'))
    })
  })
}

Page({
  data: {
    agreed: true,
    loading: false
  },

  onAgreementChange(event) {
    this.setData({ agreed: event.detail.value.length > 0 })
  },

  onWechatLogin() {
    if (!this.data.agreed) {
      wx.showToast({ title: '请先同意服务协议', icon: 'none' })
      return
    }
    if (this.data.loading) return

    this.setData({ loading: true })
    wx.login({
      success: (loginRes) => {
        if (!loginRes.code) {
          this.setData({ loading: false })
          wx.showToast({ title: '微信登录凭证获取失败', icon: 'none' })
          return
        }

        requestAuth('/auth/wechat/login', { code: loginRes.code })
          .then((result) => {
            const data = result.data || result
            const user = data.user || {}
            const sessionToken = data.sessionToken || data.token || ''
            const pendingUser = {
              loginType: 'wechat',
              sessionToken,
              openid: data.openid || user.openid || '',
              unionid: data.unionid || user.unionid || '',
              nickname: user.nickname || '微信用户',
              avatarUrl: user.avatarUrl || '',
              avatarText: (user.nickname || '微').slice(0, 1),
              role: user.role || '',
              loginTime: Date.now()
            }

            wx.setStorageSync(AUTH_KEY, Object.assign({}, pendingUser, {
              phone: user.phone || '未绑定',
              boundPhone: Boolean(data.boundPhone || user.boundPhone),
              token: data.token || sessionToken
            }))
            wx.removeStorageSync(PENDING_WECHAT_KEY)
            wx.showToast({ title: '登录成功', icon: 'success' })
            setTimeout(() => wx.switchTab({ url: '/pages/profile/profile' }), 500)
          })
          .catch((error) => {
            wx.showModal({
              title: '微信登录未完成',
              content: error.message || '请检查后端登录接口是否可用',
              showCancel: false
            })
          })
          .finally(() => {
            this.setData({ loading: false })
          })
      },
      fail: () => {
        this.setData({ loading: false })
        wx.showToast({ title: '微信登录失败', icon: 'none' })
      }
    })
  }
})

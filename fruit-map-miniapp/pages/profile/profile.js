const fallbackUser = require('../../data/user')
const api = require('../../utils/api')

const AUTH_KEY = 'authUser'
const ROLE_KEY = 'userRole'

const roles = [
  { key: 'supplier', name: '供应商', desc: '发布产地、管理供给、维护联系方式' },
  { key: 'buyer', name: '购买商', desc: '查看采购订单、收藏产地、管理收货地址' },
  { key: 'both', name: '供应商＋购买商', desc: '同时管理供给与采购需求' }
]

const supplierMenus = [
  { name: '新增水果产地', desc: '录入产地、产量、价格与联系人', url: '/pages/addOrigin/addOrigin', highlight: true },
  { name: '我的发布', desc: '管理产地信息和推广视频', url: '/pages/featureCenter/featureCenter?type=posts' },
  { name: '供应数据', desc: '查看产量、价格和浏览趋势', url: '/pages/featureCenter/featureCenter?type=supplyData' },
  { name: '询价消息', desc: '采购商咨询与合作意向', url: '/pages/featureCenter/featureCenter?type=inquiry' },
  { name: '产地资质', desc: '维护基地认证和经营资料', url: '/pages/featureCenter/featureCenter?type=qualification' }
]

const buyerMenus = [
  { name: '我的订单', desc: '查看全部采购订单', url: '/pages/featureCenter/featureCenter?type=orders' },
  { name: '采购车', desc: '已加入采购清单的水果', url: '/pages/featureCenter/featureCenter?type=cart' },
  { name: '我的收藏', desc: '关注的产地和推广视频', url: '/pages/featureCenter/featureCenter?type=favorites' },
  { name: '浏览记录', desc: '最近看过的水果产地', url: '/pages/featureCenter/featureCenter?type=history' },
  { name: '优惠券', desc: '平台补贴和采购优惠', url: '/pages/featureCenter/featureCenter?type=coupons' },
  { name: '地址管理', desc: '维护收货地址和联系人', url: '/pages/featureCenter/featureCenter?type=address' },
  { name: '联系客服', desc: '订单、售后和采购咨询', url: '/pages/featureCenter/featureCenter?type=service' }
]

const buyerOrders = [
  { name: '待付款', count: 2, url: '/pages/featureCenter/featureCenter?type=orders&status=paying' },
  { name: '待发货', count: 1, url: '/pages/featureCenter/featureCenter?type=orders&status=shipping' },
  { name: '待收货', count: 3, url: '/pages/featureCenter/featureCenter?type=orders&status=receiving' },
  { name: '待评价', count: 0, url: '/pages/featureCenter/featureCenter?type=orders&status=comment' },
  { name: '退款售后', count: 0, url: '/pages/featureCenter/featureCenter?type=orders&status=refund' }
]

Page({
  data: {
    user: Object.assign({}, fallbackUser, { avatarText: fallbackUser.nickname.slice(0, 1) }),
    roles,
    roleNames: roles.map((item) => item.name),
    roleIndex: 0,
    role: '',
    roleName: '',
    hasAuth: false,
    hasRole: false,
    showSupplier: false,
    showBuyer: false,
    supplierMenus,
    buyerMenus,
    buyerOrders
  },

  onShow() {
    this.loadAuthState()
  },

  loadAuthState(skipRefresh) {
    const authUser = wx.getStorageSync(AUTH_KEY)
    const role = wx.getStorageSync(ROLE_KEY) || (authUser && authUser.role) || ''
    const displayUser = authUser
      ? {
          nickname: authUser.nickname || fallbackUser.nickname,
          phone: authUser.phone || '未绑定',
          boundPhone: Boolean(authUser.boundPhone),
          defaultAddress: fallbackUser.defaultAddress,
          stats: authUser.stats || fallbackUser.stats,
          avatarText: authUser.avatarText || (authUser.nickname || '鲜').slice(0, 1)
        }
      : Object.assign({}, fallbackUser, { avatarText: fallbackUser.nickname.slice(0, 1) })

    this.setData({ user: displayUser, hasAuth: Boolean(authUser) })
    this.applyRole(role)
    if (authUser && !skipRefresh) this.refreshProfileFromServer()
  },

  refreshProfileFromServer() {
    api.getMe()
      .then((result) => {
        const user = result.user || result
        const authUser = wx.getStorageSync(AUTH_KEY) || {}
        const nextAuthUser = Object.assign({}, authUser, {
          nickname: user.nickname || authUser.nickname,
          phone: user.phone || authUser.phone || '未绑定',
          boundPhone: Boolean(user.boundPhone),
          role: user.role || authUser.role || '',
          avatarText: user.avatarText || authUser.avatarText,
          stats: user.stats || authUser.stats
        })
        wx.setStorageSync(AUTH_KEY, nextAuthUser)
        if (user.role) wx.setStorageSync(ROLE_KEY, user.role)
        this.loadAuthState(true)
      })
      .catch(() => {})
  },

  applyRole(role) {
    const roleIndex = roles.findIndex((item) => item.key === role)
    const currentRole = roleIndex > -1 ? roles[roleIndex] : null
    this.setData({
      role,
      roleIndex: roleIndex > -1 ? roleIndex : 0,
      roleName: currentRole ? currentRole.name : '',
      hasRole: Boolean(currentRole),
      showSupplier: role === 'supplier' || role === 'both',
      showBuyer: role === 'buyer' || role === 'both'
    })
  },

  saveRole(role) {
    wx.setStorageSync(ROLE_KEY, role)
    const authUser = wx.getStorageSync(AUTH_KEY) || {}
    wx.setStorageSync(AUTH_KEY, Object.assign({}, authUser, { role }))
    this.applyRole(role)
    api.updateRole(role).catch(() => {})
  },

  onGoLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  onBindPhoneTap() {
    const authUser = wx.getStorageSync(AUTH_KEY)
    if (!authUser || !authUser.token) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    wx.setStorageSync('pendingWechatUser', Object.assign({}, authUser, {
      sessionToken: authUser.token || authUser.sessionToken
    }))
    wx.navigateTo({ url: '/pages/bindPhone/bindPhone' })
  },

  onLoginRoleTap(event) {
    this.saveRole(event.currentTarget.dataset.role)
    wx.showToast({ title: '身份已选择', icon: 'success' })
  },

  onRolePickerChange(event) {
    const roleIndex = Number(event.detail.value)
    this.saveRole(roles[roleIndex].key)
    wx.showToast({ title: '身份已切换', icon: 'success' })
  },

  onMenuTap(event) {
    const url = event.currentTarget.dataset.url
    if (!url) {
      wx.showToast({ title: '功能建设中', icon: 'none' })
      return
    }
    wx.navigateTo({ url })
  },

  onLogoutTap() {
    wx.removeStorageSync(AUTH_KEY)
    wx.removeStorageSync(ROLE_KEY)
    this.loadAuthState()
  }
})

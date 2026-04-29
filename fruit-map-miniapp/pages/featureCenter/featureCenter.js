const api = require('../../utils/api')

const featureMeta = {
  orders: { title: '我的订单', subtitle: '采购订单、待付款、待收货与售后进度', actionText: '联系供应商' },
  cart: { title: '采购车', subtitle: '把意向水果加入采购清单，再统一询价', actionText: '去沟通' },
  favorites: { title: '我的收藏', subtitle: '收藏的产地与推广视频', actionText: '联系基地' },
  history: { title: '浏览记录', subtitle: '最近看过的产地、视频和报价信息', actionText: '再次沟通' },
  coupons: { title: '优惠券', subtitle: '采购补贴、冷链券和平台服务券', actionText: '立即使用' },
  address: { title: '地址管理', subtitle: '维护收货仓、联系人与默认地址', actionText: '新增地址' },
  service: { title: '联系客服', subtitle: '订单、售后、认证与采购咨询', actionText: '打开消息' },
  posts: { title: '我的发布', subtitle: '管理产地信息和推广视频', actionText: '去发布视频' },
  supplyData: { title: '供应数据', subtitle: '产量、报价、浏览和询价趋势', actionText: '查看消息' },
  inquiry: { title: '询价消息', subtitle: '买家询价、样品、报价沟通', actionText: '打开消息' },
  qualification: { title: '产地资质', subtitle: '基地认证、经营资料和检测报告', actionText: '上传资料' }
}

Page({
  data: {
    type: 'orders',
    feature: Object.assign({ list: [] }, featureMeta.orders)
  },

  onLoad(options) {
    const type = options.type || 'orders'
    const meta = featureMeta[type] || featureMeta.orders
    this.setData({ type, feature: Object.assign({ list: [] }, meta) })
    wx.setNavigationBarTitle({ title: meta.title })
    this.loadFeature(type)
  },

  loadFeature(type) {
    api.getFeature(type)
      .then((list) => {
        this.setData({ feature: Object.assign({}, this.data.feature, { list: list || [] }) })
      })
      .catch((error) => wx.showToast({ title: error.message || '数据加载失败', icon: 'none' }))
  },

  onActionTap() {
    const { type } = this.data
    if (type === 'posts') {
      wx.navigateTo({ url: '/pages/publishVideo/publishVideo' })
      return
    }
    if (type === 'qualification') {
      wx.showToast({ title: '资质上传功能待开通', icon: 'none' })
      return
    }
    wx.switchTab({ url: '/pages/messages/messages' })
  },

  onItemTap() {
    wx.showToast({ title: '已读取服务器数据', icon: 'none' })
  }
})

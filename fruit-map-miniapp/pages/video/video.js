const api = require('../../utils/api')

Page({
  data: {
    categories: ['全部', '苹果', '柑橘', '葡萄', '热带水果'],
    activeCategory: '全部',
    videos: [],
    filteredVideos: []
  },

  onShow() {
    this.loadVideos()
  },

  loadVideos() {
    api.getVideos()
      .then((list) => {
        const nextVideos = list || []
        this.setData({ videos: nextVideos }, () => this.applyFilter())
      })
      .catch((error) => wx.showToast({ title: error.message || '视频加载失败', icon: 'none' }))
  },

  onCategoryTap(event) {
    this.setData({ activeCategory: event.currentTarget.dataset.category }, () => this.applyFilter())
  },

  applyFilter() {
    const category = this.data.activeCategory
    this.setData({
      filteredVideos: category === '全部'
        ? this.data.videos
        : this.data.videos.filter((item) => item.fruit === category)
    })
  },

  canUseSupplierFeature() {
    if (!wx.getStorageSync('authUser')) return false
    const role = wx.getStorageSync('userRole')
    return role === 'supplier' || role === 'both'
  },

  onPublishTap() {
    if (!this.canUseSupplierFeature()) {
      wx.showModal({
        title: '需要供应商身份',
        content: '发布视频需要先登录，并选择供应商或供应商＋购买商身份。',
        confirmText: '去切换',
        success: (res) => {
          if (res.confirm) wx.switchTab({ url: '/pages/profile/profile' })
        }
      })
      return
    }
    wx.navigateTo({ url: '/pages/publishVideo/publishVideo' })
  }
})

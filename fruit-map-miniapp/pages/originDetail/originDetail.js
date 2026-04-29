const api = require('../../utils/api')

const fruitIcons = {
  苹果: '/assets/icons/apple.png',
  柑橘: '/assets/icons/citrus.png',
  葡萄: '/assets/icons/grape.png',
  热带水果: '/assets/icons/tropical.png'
}

const fruitImages = {
  苹果: '/assets/origins/apple-yantai.png',
  柑橘: '/assets/origins/citrus-ganan.png',
  葡萄: '/assets/origins/grape-binchuan.png',
  热带水果: '/assets/origins/mango-panzhihua.png'
}

Page({
  data: {
    origin: null,
    markers: [],
    relatedVideos: []
  },

  onLoad(options) {
    if (!options.id) {
      wx.showToast({ title: '产地不存在', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 500)
      return
    }
    this.loadOrigin(options.id)
  },

  loadOrigin(id) {
    api.getOrigin(id)
      .then((origin) => {
        this.applyOrigin(origin)
        api.recordOriginHistory(id).catch(() => {})
      })
      .catch((error) => {
        wx.showToast({ title: error.message || '产地加载失败', icon: 'none' })
        setTimeout(() => wx.navigateBack(), 700)
      })
  },

  applyOrigin(origin) {
    const normalizedOrigin = Object.assign({}, origin, {
      image: origin.image || fruitImages[origin.fruit] || '/assets/origins/apple-yantai.png'
    })
    const videoIds = Array.isArray(normalizedOrigin.videos)
      ? normalizedOrigin.videos
      : String(normalizedOrigin.videos || '').split(/\s+/).filter(Boolean)
    const setPage = (videos) => {
      this.setData({
        origin: normalizedOrigin,
        relatedVideos: (videos || []).filter((video) => videoIds.indexOf(video.id) > -1 || video.origin === normalizedOrigin.name),
        markers: [{
          id: 1,
          latitude: Number(normalizedOrigin.latitude),
          longitude: Number(normalizedOrigin.longitude),
          iconPath: fruitIcons[normalizedOrigin.fruit] || '/assets/icons/all.png',
          title: normalizedOrigin.name,
          width: 34,
          height: 34,
          callout: {
            content: normalizedOrigin.name,
            color: '#203a25',
            fontSize: 12,
            borderRadius: 8,
            bgColor: '#ffffff',
            padding: 8,
            display: 'ALWAYS'
          }
        }]
      })
    }

    api.getVideos().then(setPage).catch(() => setPage([]))
  },

  onPreviewImage() {
    if (!this.data.origin || !this.data.origin.image) return
    wx.previewImage({ current: this.data.origin.image, urls: [this.data.origin.image] })
  },

  onNavigate() {
    const origin = this.data.origin
    if (!origin) return
    const latitude = Number(origin.latitude)
    const longitude = Number(origin.longitude)
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
      wx.showToast({ title: '产地坐标无效', icon: 'none' })
      return
    }
    wx.openLocation({
      latitude,
      longitude,
      scale: 16,
      name: origin.name,
      address: origin.region,
      fail: () => wx.showToast({ title: '无法打开导航', icon: 'none' })
    })
  },

  onContactSupplier() {
    const origin = this.data.origin
    if (!origin) return
    if (!wx.getStorageSync('authUser')) {
      wx.showModal({
        title: '请先登录',
        content: '联系供应商需要先登录账号。',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) wx.navigateTo({ url: '/pages/login/login' })
        }
      })
      return
    }
    api.startMessage({
      originId: origin.id,
      title: `${origin.name}供应商`,
      fruit: origin.fruit,
      origin: origin.name,
      message: `您好，我想咨询${origin.name}的供货情况。`
    })
      .then((conversation) => wx.navigateTo({ url: `/pages/chat/chat?id=${conversation.id}` }))
      .catch((error) => wx.showToast({ title: error.message || '发起沟通失败', icon: 'none' }))
  }
})

const api = require('../../utils/api')

const categories = [
  { name: '全部', icon: '/assets/icons/all.png' },
  { name: '苹果', icon: '/assets/icons/apple.png' },
  { name: '柑橘', icon: '/assets/icons/citrus.png' },
  { name: '葡萄', icon: '/assets/icons/grape.png' },
  { name: '热带水果', icon: '/assets/icons/tropical.png' }
]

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
    latitude: 34.3416,
    longitude: 108.9398,
    scale: 4,
    origins: [],
    categories,
    activeCategory: '全部',
    filteredOrigins: [],
    markers: [],
    selectedOrigin: null,
    showMap: true
  },

  onLoad() {
    this.loadOrigins()
  },

  onShow() {
    this.setData({ showMap: true })
    this.loadOrigins()
  },

  onHide() {
    this.setData({ showMap: false, selectedOrigin: null })
  },

  normalizeOrigin(origin) {
    return Object.assign({}, origin, {
      image: origin.image || fruitImages[origin.fruit] || '/assets/origins/apple-yantai.png'
    })
  },

  loadOrigins() {
    api.getOrigins()
      .then((list) => {
        this.applyOrigins(list || [])
      })
      .catch((error) => wx.showToast({ title: error.message || '产地加载失败', icon: 'none' }))
  },

  applyOrigins(list) {
    const origins = list.map((item) => this.normalizeOrigin(item))
    const filteredOrigins = this.filterOrigins(origins, this.data.activeCategory || '全部')
    this.setData({
      origins,
      filteredOrigins,
      markers: this.buildMarkers(filteredOrigins),
      selectedOrigin: null
    })
  },

  filterOrigins(origins, category) {
    return category === '全部' ? origins : origins.filter((item) => item.fruit === category)
  },

  buildMarkers(list) {
    return list.map((item, index) => ({
      id: index + 1,
      originId: item.id,
      latitude: Number(item.latitude),
      longitude: Number(item.longitude),
      iconPath: fruitIcons[item.fruit] || '/assets/icons/all.png',
      title: item.fruit + ' · ' + item.name,
      width: 34,
      height: 34,
      callout: {
        content: item.fruit,
        color: '#203a25',
        fontSize: 12,
        borderRadius: 8,
        bgColor: '#ffffff',
        padding: 8,
        display: 'BYCLICK'
      }
    }))
  },

  onCategoryTap(event) {
    const activeCategory = event.currentTarget.dataset.category
    const filteredOrigins = this.filterOrigins(this.data.origins, activeCategory)
    this.setData({
      activeCategory,
      filteredOrigins,
      markers: this.buildMarkers(filteredOrigins),
      selectedOrigin: null
    })
  },

  onMarkerTap(event) {
    const marker = this.data.markers.find((item) => item.id === event.detail.markerId)
    if (!marker) return
    this.setData({
      selectedOrigin: this.data.filteredOrigins.find((item) => item.id === marker.originId)
    })
  },

  onCloseCard() {
    this.setData({ selectedOrigin: null })
  },

  onViewDetail(event) {
    wx.navigateTo({ url: '/pages/originDetail/originDetail?id=' + event.detail.id })
  }
})

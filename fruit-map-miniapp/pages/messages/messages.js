const api = require('../../utils/api')

const tabs = [
  { key: 'all', name: '全部' },
  { key: 'supplier', name: '供应商' },
  { key: 'buyer', name: '购买商' }
]

Page({
  data: {
    tabs,
    activeTab: 'all',
    conversations: [],
    filteredConversations: []
  },

  onShow() {
    if (!wx.getStorageSync('authUser')) {
      wx.showModal({
        title: '请先登录',
        content: '消息功能需要登录后使用。',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) wx.navigateTo({ url: '/pages/login/login' })
        }
      })
      return
    }
    this.loadConversations()
  },

  loadConversations() {
    api.getMessages()
      .then((list) => this.setConversations(list || []))
      .catch((error) => wx.showToast({ title: error.message || '消息加载失败', icon: 'none' }))
  },

  setConversations(conversations) {
    this.setData({ conversations }, () => this.applyFilter())
  },

  onTabTap(event) {
    this.setData({ activeTab: event.currentTarget.dataset.key }, () => this.applyFilter())
  },

  applyFilter() {
    const { activeTab, conversations } = this.data
    const filteredConversations = activeTab === 'all'
      ? conversations
      : conversations.filter((item) => item.role === activeTab)
    this.setData({ filteredConversations })
  },

  onChatTap(event) {
    wx.navigateTo({ url: `/pages/chat/chat?id=${event.currentTarget.dataset.id}` })
  }
})

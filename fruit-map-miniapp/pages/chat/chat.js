const api = require('../../utils/api')

Page({
  data: {
    conversation: null,
    messages: [],
    inputValue: '',
    quickTexts: ['请发一下今日报价', '可以安排样品吗', '到仓价是多少', '方便电话沟通吗']
  },

  onLoad(options) {
    const id = options.id
    if (!id) {
      wx.showToast({ title: '会话不存在', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 500)
      return
    }
    this.loadConversation(id)
  },

  loadConversation(id) {
    api.getMessage(id)
      .then((conversation) => this.setConversation(conversation))
      .catch((error) => {
        wx.showToast({ title: error.message || '会话加载失败', icon: 'none' })
        setTimeout(() => wx.navigateBack(), 700)
      })
  },

  setConversation(conversation) {
    this.setData({ conversation, messages: conversation.messages || [] })
    wx.setNavigationBarTitle({ title: conversation.title })
  },

  onInput(event) {
    this.setData({ inputValue: event.detail.value })
  },

  onQuickTap(event) {
    this.sendMessage(event.currentTarget.dataset.text)
  },

  onSendTap() {
    this.sendMessage(this.data.inputValue)
  },

  sendMessage(rawText) {
    const text = String(rawText || '').trim()
    const { conversation, messages } = this.data
    if (!text || !conversation) return

    const now = this.formatTime(new Date())
    const nextMessage = { from: 'me', text, time: now }
    const nextMessages = messages.concat(nextMessage)

    this.setData({ messages: nextMessages, inputValue: '' })
    api.sendMessage(conversation.id, text, now)
      .then((result) => {
        if (result && result.conversation) this.setConversation(result.conversation)
        wx.showToast({ title: '已发送', icon: 'success' })
      })
      .catch((error) => wx.showToast({ title: error.message || '发送失败', icon: 'none' }))
  },

  formatTime(date) {
    const hour = String(date.getHours()).padStart(2, '0')
    const minute = String(date.getMinutes()).padStart(2, '0')
    return `${hour}:${minute}`
  }
})

const api = require('../../utils/api')

Page({
  data: {
    categories: ['苹果', '柑橘', '葡萄', '热带水果'],
    categoryIndex: 0,
    form: {
      cover: '',
      title: '',
      origin: '',
      intro: ''
    }
  },

  onLoad() {
    if (!wx.getStorageSync('authUser')) {
      wx.showModal({ title: '请先登录', content: '发布视频需要先登录账号。', showCancel: false, success: () => wx.navigateBack() })
      return
    }
    const role = wx.getStorageSync('userRole')
    if (role !== 'supplier' && role !== 'both') {
      wx.showModal({ title: '需要供应商身份', content: '发布视频需要切换为供应商或供应商+购买商身份。', showCancel: false, success: () => wx.navigateBack() })
    }
  },

  onCategoryChange(event) {
    this.setData({ categoryIndex: Number(event.detail.value) })
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field
    this.setData({ ['form.' + field]: event.detail.value })
  },

  onChooseCover() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => this.setData({ 'form.cover': res.tempFilePaths[0] })
    })
  },

  uploadCoverIfNeeded(coverPath) {
    if (!coverPath || coverPath.indexOf('http') === 0 || coverPath.indexOf('/assets/') === 0) {
      return Promise.resolve(coverPath)
    }
    return new Promise((resolve, reject) => {
      wx.getFileSystemManager().readFile({
        filePath: coverPath,
        encoding: 'base64',
        success: (res) => {
          api.uploadImage({
            fileName: coverPath.split('/').pop() || 'cover.jpg',
            fileType: 'image/jpeg',
            data: res.data
          }).then((result) => resolve(result.url)).catch(reject)
        },
        fail: reject
      })
    })
  },

  onSubmit() {
    const form = this.data.form
    if (!form.title || !form.origin || !form.intro) {
      wx.showToast({ title: '请完善视频信息', icon: 'none' })
      return
    }
    const authUser = wx.getStorageSync('authUser') || {}
    const video = {
      cover: form.cover || '/assets/origins/citrus-ganan.png',
      title: form.title,
      author: authUser.nickname || '供应商',
      fruit: this.data.categories[this.data.categoryIndex],
      origin: form.origin,
      intro: form.intro,
      views: '0',
      likes: 0
    }

    wx.showLoading({ title: '发布中' })
    this.uploadCoverIfNeeded(video.cover)
      .then((coverUrl) => api.createVideo(Object.assign({}, video, { cover: coverUrl })))
      .then(() => {
        wx.hideLoading()
        wx.showToast({ title: '发布成功', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 500)
      })
      .catch((error) => {
        wx.hideLoading()
        wx.showToast({ title: error.message || '发布失败', icon: 'none' })
      })
  }
})

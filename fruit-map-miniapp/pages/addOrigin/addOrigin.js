const api = require('../../utils/api')

Page({
  data: {
    fruits: ['苹果', '柑橘', '葡萄', '热带水果'],
    fruitIndex: 0,
    form: {
      name: '',
      fruit: '苹果',
      region: '',
      latitude: '',
      longitude: '',
      status: '',
      currentYield: '',
      estimatedOutput: '',
      estimatedPrice: '',
      contactName: '',
      phone: '',
      description: '',
      image: ''
    }
  },

  onLoad() {
    if (!wx.getStorageSync('authUser')) {
      wx.showModal({ title: '请先登录', content: '新增水果产地需要先登录账号。', showCancel: false, success: () => wx.navigateBack() })
      return
    }
    const role = wx.getStorageSync('userRole')
    if (role !== 'supplier' && role !== 'both') {
      wx.showModal({ title: '需要供应商身份', content: '新增水果产地需要切换为供应商或供应商+购买商身份。', showCancel: false, success: () => wx.navigateBack() })
    }
  },

  onFruitChange(event) {
    const fruitIndex = Number(event.detail.value)
    this.setData({ fruitIndex, 'form.fruit': this.data.fruits[fruitIndex] })
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field
    this.setData({ ['form.' + field]: event.detail.value })
  },

  onChooseImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => this.setData({ 'form.image': res.tempFilePaths[0] })
    })
  },

  onChooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        this.setData({
          'form.region': res.address || res.name || this.data.form.region,
          'form.latitude': String(res.latitude),
          'form.longitude': String(res.longitude)
        })
      },
      fail: () => wx.showToast({ title: '可手动填写坐标', icon: 'none' })
    })
  },

  uploadImageIfNeeded(imagePath) {
    if (!imagePath || imagePath.indexOf('http') === 0 || imagePath.indexOf('/assets/') === 0) {
      return Promise.resolve(imagePath)
    }
    return new Promise((resolve, reject) => {
      wx.getFileSystemManager().readFile({
        filePath: imagePath,
        encoding: 'base64',
        success: (res) => {
          api.uploadImage({
            fileName: imagePath.split('/').pop() || 'origin.jpg',
            fileType: 'image/jpeg',
            data: res.data
          }).then((result) => resolve(result.url)).catch(reject)
        },
        fail: reject
      })
    })
  },

  validate(form) {
    const requiredFields = [
      { key: 'name', label: '产地名称' },
      { key: 'region', label: '地区' },
      { key: 'latitude', label: '纬度' },
      { key: 'longitude', label: '经度' },
      { key: 'status', label: '生长状态' },
      { key: 'currentYield', label: '当前产量' },
      { key: 'estimatedOutput', label: '预计产出' },
      { key: 'estimatedPrice', label: '预计价格' },
      { key: 'contactName', label: '联系人' },
      { key: 'phone', label: '联系电话' }
    ]
    for (let i = 0; i < requiredFields.length; i += 1) {
      const item = requiredFields[i]
      if (!form[item.key]) {
        wx.showToast({ title: '请填写' + item.label, icon: 'none' })
        return false
      }
    }
    const latitude = Number(form.latitude)
    const longitude = Number(form.longitude)
    if (Number.isNaN(latitude) || latitude < -90 || latitude > 90) {
      wx.showToast({ title: '纬度范围为 -90 到 90', icon: 'none' })
      return false
    }
    if (Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
      wx.showToast({ title: '经度范围为 -180 到 180', icon: 'none' })
      return false
    }
    return true
  },

  onSubmit() {
    const form = Object.assign({}, this.data.form)
    if (!this.validate(form)) return

    const origin = {
      name: form.name,
      fruit: form.fruit,
      region: form.region,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      status: form.status,
      currentYield: form.currentYield,
      estimatedOutput: form.estimatedOutput,
      estimatedPrice: form.estimatedPrice,
      contactName: form.contactName,
      phone: form.phone,
      description: form.description || '用户自行添加的水果产地信息。',
      image: form.image,
      videos: [],
      isCustom: true
    }

    wx.showLoading({ title: '提交中' })
    this.uploadImageIfNeeded(origin.image)
      .then((imageUrl) => api.createOrigin(Object.assign({}, origin, { image: imageUrl })))
      .then(() => {
        wx.hideLoading()
        wx.showToast({ title: '提交成功', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 500)
      })
      .catch((error) => {
        wx.hideLoading()
        wx.showToast({ title: error.message || '提交失败', icon: 'none' })
      })
  }
})

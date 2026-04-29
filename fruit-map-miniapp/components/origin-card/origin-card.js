Component({
  properties: {
    origin: {
      type: Object,
      value: null
    }
  },

  methods: {
    onViewDetail() {
      if (!this.data.origin || !this.data.origin.id) return
      this.triggerEvent('detail', { id: this.data.origin.id })
    },

    onPreviewImage() {
      if (!this.data.origin || !this.data.origin.image) return
      wx.previewImage({
        current: this.data.origin.image,
        urls: [this.data.origin.image]
      })
    },

    onClose() {
      this.triggerEvent('close')
    }
  }
})
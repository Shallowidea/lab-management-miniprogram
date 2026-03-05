// pages/reagent/detail.js
const cloud = require('../../utils/cloud')
const { formatDate, showToast } = require('../../utils/util')

Page({
  data: {
    reagent: null,
    loading: true,
    qty: 1,
    cartList: [],
    inCart: false,
    stockLogs: [],
    showLogs: false,
    imageError: false,
  },

  async onLoad(options) {
    this.reagentId = options.id
    await this.loadDetail()
    this.checkCart()
  },

  onShow() {
    this.checkCart()
  },

  async loadDetail() {
    this.setData({ loading: true })
    try {
      const res = await cloud.callFunction('reagent', 'detail', { id: this.reagentId })
      if (res.code === 0) {
        this.setData({ reagent: res.data })
        wx.setNavigationBarTitle({ title: res.data.name })
      }
    } catch (e) {
      showToast('加载失败')
    } finally {
      this.setData({ loading: false })
    }
  },

  checkCart() {
    const cart = wx.getStorageSync('cartList') || []
    const inCart = cart.some(c => c.reagent_id === this.reagentId)
    this.setData({ cartList: cart, inCart })
  },

  onQtyChange(e) {
    this.setData({ qty: e.detail })
  },

  // 加入申请清单
  addToCart() {
    const { reagent, qty, cartList } = this.data
    if (reagent.stock <= 0) { showToast('库存已耗尽'); return }
    if (qty > reagent.stock) { showToast(`最多可申请 ${reagent.stock} ${reagent.unit}`); return }

    const existing = cartList.findIndex(c => c.reagent_id === reagent._id)
    let newCart = [...cartList]
    if (existing >= 0) {
      const totalQty = newCart[existing].qty + qty
      if (totalQty > reagent.stock) { showToast(`总申请量不能超过库存`); return }
      newCart[existing].qty = totalQty
    } else {
      newCart.push({
        reagent_id: reagent._id,
        reagent_name: reagent.name,
        spec: reagent.spec,
        unit: reagent.unit,
        qty,
        stock: reagent.stock,
      })
    }

    getApp().updateCart(newCart)
    this.setData({ cartList: newCart, inCart: true })
    showToast('已加入申请清单', 'success')
  },

  // 直接去申请（加入清单后跳转）
  applyNow() {
    this.addToCart()
    setTimeout(() => wx.navigateTo({ url: '/pages/apply/index' }), 500)
  },

  // 查看库存日志（仅管理员）
  async toggleLogs() {
    if (this.data.showLogs) {
      this.setData({ showLogs: false }); return
    }
    try {
      const res = await cloud.callFunction('stock', 'logs', {
        reagent_id: this.reagentId, pageSize: 10
      })
      this.setData({ stockLogs: res.data || [], showLogs: true })
    } catch (e) {
      showToast('仅管理员可查看')
    }
  },

  // 跳转编辑（管理员）
  goEdit() {
    wx.navigateTo({ url: `/pages/admin/stock?id=${this.reagentId}&mode=edit` })
  },

  // 图片加载失败处理
  onImageError(e) {
    console.log('试剂详情图片加载失败')
    this.setData({ imageError: true })
  },
})

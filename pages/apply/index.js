// pages/apply/index.js
const cloud = require('../../utils/cloud')
const auth = require('../../utils/auth')
const { showToast, showLoading, hideLoading } = require('../../utils/util')

Page({
  data: {
    cartList: [],
    purpose: '',
    project: '',
    submitting: false,
  },

  onLoad() {
    this.loadCart()
  },

  onShow() {
    this.loadCart()
  },

  loadCart() {
    const cart = wx.getStorageSync('cartList') || []
    this.setData({ cartList: cart })
  },

  // 修改清单中某项数量
  onItemQtyChange(e) {
    const { index } = e.currentTarget.dataset
    const qty = e.detail
    const cartList = [...this.data.cartList]
    cartList[index].qty = qty
    this.setData({ cartList })
    getApp().updateCart(cartList)
  },

  // 删除清单项
  removeItem(e) {
    const { index } = e.currentTarget.dataset
    const cartList = [...this.data.cartList]
    cartList.splice(index, 1)
    this.setData({ cartList })
    getApp().updateCart(cartList)
  },

  // 清空清单
  clearCart() {
    wx.showModal({
      title: '确认清空',
      content: '确定清空申请清单吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({ cartList: [] })
          getApp().updateCart([])
        }
      }
    })
  },

  onPurposeInput(e) {
    this.setData({ purpose: e.detail })
  },

  onProjectInput(e) {
    this.setData({ project: e.detail })
  },

  // 跳转到试剂库
  goReagent() {
    wx.switchTab({ url: '/pages/reagent/index' })
  },

  // 提交领用申请
  async submit() {
    const { cartList, purpose, project } = this.data
    if (cartList.length === 0) { showToast('申请清单为空'); return }
    if (!purpose.trim()) { showToast('请填写用途'); return }

    // 确保已登录
    const userInfo = await auth.ensureLogin()
    if (!userInfo) { showToast('请先登录'); return }

    this.setData({ submitting: true })
    showLoading('提交中...')

    try {
      const res = await cloud.callFunction('apply', 'submit', {
        items: cartList,
        purpose: purpose.trim(),
        project: project.trim(),
      })

      if (res.code === 0) {
        // 清空购物车
        getApp().updateCart([])
        this.setData({ cartList: [], purpose: '', project: '' })

        wx.showModal({
          title: '领用成功',
          content: '领用记录已保存，库存已扣减',
          showCancel: false,
          success: () => {
            wx.switchTab({ url: '/pages/record/index' })
          }
        })
      } else {
        showToast(res.msg || '提交失败')
      }
    } catch (e) {
      showToast('网络错误，请重试')
    } finally {
      hideLoading()
      this.setData({ submitting: false })
    }
  },
})

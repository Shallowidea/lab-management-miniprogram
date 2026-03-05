// pages/admin/index.js
const cloud = require('../../utils/cloud')
const { showToast } = require('../../utils/util')

Page({
  data: {
    isAdmin: false,
    warningList: [],
    warningCount: 0,
    loading: true,
  },

  async onLoad() {
    const app = getApp()
    if (!app.globalData.isAdmin) {
      wx.showToast({ title: '无管理员权限', icon: 'error' })
      setTimeout(() => wx.navigateBack(), 1500)
      return
    }
    this.setData({ isAdmin: true })
    await this.loadWarning()
  },

  onShow() {
    this.loadWarning()
  },

  async loadWarning() {
    this.setData({ loading: true })
    try {
      const res = await cloud.callFunction('stock', 'warning', {})
      this.setData({
        warningList: res.data || [],
        warningCount: (res.data || []).length,
      })
    } catch (e) {}
    finally { this.setData({ loading: false }) }
  },

  // 跳转新增试剂
  goAddReagent() {
    wx.navigateTo({ url: '/pages/admin/stock?mode=add' })
  },

  // 跳转预警试剂入库
  goStockIn(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/admin/stock?id=${id}&mode=in` })
  },

  // 跳转试剂详情
  goDetail(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/reagent/detail?id=${id}` })
  },

  // 跳转全部库存
  goAllStock() {
    wx.navigateTo({ url: '/pages/admin/stock-log' })
  },

  // 跳转用户管理
  goUsers() {
    wx.navigateTo({ url: '/pages/admin/users' })
  },

  onPullDownRefresh() {
    this.loadWarning().then(() => wx.stopPullDownRefresh())
  },
})

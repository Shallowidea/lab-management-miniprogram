// pages/home/index.js
const cloud = require('../../utils/cloud')
const { formatTime, showToast } = require('../../utils/util')
const auth = require('../../utils/auth')

Page({
  data: {
    userInfo: null,
    isAdmin: false,
    notice: '',
    warningList: [],     // 库存预警列表
    totalReagents: 0,    // 试剂总数
    todayApply: 0,       // 今日领用次数
    myApplyCount: 0,     // 我的申请总数
    cartCount: 0,
    loading: true,
  },

  async onLoad() {
    // 检查登录状态
    const app = getApp()
    if (app.checkLoginRequired()) {
      console.log('用户未登录，跳转到登录页')
      wx.reLaunch({ url: '/pages/login/index' })
      return
    }
    
    this.setData({
      userInfo: app.globalData.userInfo,
      isAdmin: app.globalData.isAdmin,
      cartCount: (wx.getStorageSync('cartList') || []).length,
    })
    await this.loadData()
  },

  async onShow() {
    const app = getApp()
    this.setData({
      userInfo: app.globalData.userInfo,
      isAdmin: app.globalData.isAdmin,
      cartCount: (wx.getStorageSync('cartList') || []).length,
    })
    // 刷新预警
    this.loadWarning()
  },

  async loadData() {
    this.setData({ loading: true })
    try {
      const [statsRes, warningRes, myApplyRes] = await Promise.all([
        cloud.callFunction('reagent', 'list', { pageSize: 1 }),
        cloud.callFunction('stock', 'warning', {}),
        cloud.callFunction('apply', 'myList', { pageSize: 1 }),
      ])
      this.setData({
        totalReagents: statsRes.total || 0,
        warningList: (warningRes.data || []).slice(0, 5),
        myApplyCount: myApplyRes.total || 0,
      })
    } catch (e) {
      console.error(e)
    } finally {
      this.setData({ loading: false })
    }
  },

  async loadWarning() {
    try {
      const res = await cloud.callFunction('stock', 'warning', {})
      this.setData({ warningList: (res.data || []).slice(0, 5) })
    } catch (e) {}
  },

  // 跳转试剂库
  goReagent() {
    wx.switchTab({ url: '/pages/reagent/index' })
  },

  // 跳转申请记录
  goRecord() {
    wx.switchTab({ url: '/pages/record/index' })
  },

  // 跳转申请清单（购物车）
  goApply() {
    wx.navigateTo({ url: '/pages/apply/index' })
  },

  // 跳转管理后台
  goAdmin() {
    wx.navigateTo({ url: '/pages/admin/index' })
  },

  // 跳转预警试剂详情
  goWarningDetail(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/reagent/detail?id=${id}` })
  },

  // 跳转库存预警页面
  goWarning() {
    const app = getApp()
    if (app.globalData.isAdmin) {
      wx.navigateTo({ url: '/pages/admin/index' })
    } else {
      // 非管理员跳转到试剂库页面
      wx.switchTab({ url: '/pages/reagent/index' })
    }
  },

  onPullDownRefresh() {
    this.loadData().then(() => wx.stopPullDownRefresh())
  },
})

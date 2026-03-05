// pages/record/index.js
const cloud = require('../../utils/cloud')
const auth = require('../../utils/auth')
const { formatTime, fromNow, showToast } = require('../../utils/util')

Page({
  data: {
    recordList: [],
    loading: false,
    page: 1,
    hasMore: true,
    isAdmin: false,
    showAll: false,   // 管理员查看全部
  },

  async onLoad() {
    const app = getApp()
    this.setData({ isAdmin: app.globalData.isAdmin })
    await auth.ensureLogin()
    this.loadRecords()
  },

  onShow() {
    const app = getApp()
    this.setData({ isAdmin: app.globalData.isAdmin })
  },

  async loadRecords(reset = true) {
    if (this.data.loading) return
    this.setData({ loading: true })
    const page = reset ? 1 : this.data.page
    try {
      const action = this.data.showAll ? 'allList' : 'myList'
      const res = await cloud.callFunction('apply', action, { page, pageSize: 20 })
      const newList = (res.data || []).map(r => ({
        ...r,
        timeStr: fromNow(r.apply_time ? new Date(r.apply_time) : null),
        statusText: { done: '已完成', cancelled: '已撤销' }[r.status] || '已完成',
        statusClass: r.status === 'cancelled' ? 'tag-rejected' : 'tag-approved',
      }))
      const recordList = reset ? newList : [...this.data.recordList, ...newList]
      this.setData({ recordList, page: page + 1, hasMore: newList.length === 20 })
    } catch (e) {
      showToast('加载失败')
    } finally {
      this.setData({ loading: false })
    }
  },

  // 切换"我的"和"全部"
  toggleShowAll() {
    if (!this.data.isAdmin) return
    this.setData({ showAll: !this.data.showAll })
    this.loadRecords()
  },

  // 查看详情
  goDetail(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/record/detail?id=${id}` })
  },

  onReachBottom() {
    if (this.data.hasMore) this.loadRecords(false)
  },

  onPullDownRefresh() {
    this.loadRecords().then(() => wx.stopPullDownRefresh())
  },
})

// pages/admin/stock-log.js
const cloud = require('../../utils/cloud')
const { formatTime } = require('../../utils/util')

Page({
  data: {
    logs: [], loading: false, page: 1, hasMore: true,
  },

  onLoad() { this.loadLogs() },

  async loadLogs(reset = true) {
    if (this.data.loading) return
    this.setData({ loading: true })
    const page = reset ? 1 : this.data.page
    try {
      const res = await cloud.callFunction('stock', 'logs', { page, pageSize: 30 })
      const newLogs = (res.data || []).map(l => ({
        ...l,
        timeStr: l.log_time ? formatTime(new Date(l.log_time)) : '',
        typeText: { in: '入库', out: '出库', adjust: '调整' }[l.type] || l.type,
        typeClass: { in: 'type-in', out: 'type-out', adjust: 'type-adjust' }[l.type] || '',
      }))
      const logs = reset ? newLogs : [...this.data.logs, ...newLogs]
      this.setData({ logs, page: page + 1, hasMore: newLogs.length === 30 })
    } catch (e) {}
    finally { this.setData({ loading: false }) }
  },

  onReachBottom() { if (this.data.hasMore) this.loadLogs(false) },
  onPullDownRefresh() { this.loadLogs().then(() => wx.stopPullDownRefresh()) },
})

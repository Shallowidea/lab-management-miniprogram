// pages/record/detail.js
const cloud = require('../../utils/cloud')
const { formatTime, showToast, showLoading, hideLoading } = require('../../utils/util')

Page({
  data: {
    record: null,
    loading: true,
    isOwner: false,
    canCancel: false,
  },

  async onLoad(options) {
    this.recordId = options.id
    await this.loadDetail()
  },

  async loadDetail() {
    this.setData({ loading: true })
    try {
      const res = await cloud.callFunction('apply', 'detail', { id: this.recordId })
      if (res.code === 0) {
        const record = res.data
        const app = getApp()
        const userInfo = app.globalData.userInfo

        // 判断是否本人 + 是否可撤销（当天）
        const isOwner = userInfo && record.applicant_id === userInfo.openid
        const applyTime = record.apply_time ? new Date(record.apply_time) : null
        const isSameDay = applyTime && applyTime.toDateString() === new Date().toDateString()
        const canCancel = isOwner && record.status === 'done' && isSameDay

        this.setData({
          record: {
            ...record,
            timeStr: applyTime ? formatTime(applyTime) : '',
          },
          isOwner,
          canCancel,
        })
      }
    } catch (e) {
      showToast('加载失败')
    } finally {
      this.setData({ loading: false })
    }
  },

  // 撤销领用
  cancelRecord() {
    wx.showModal({
      title: '确认撤销',
      content: '撤销后库存将恢复，是否确认？',
      success: async (res) => {
        if (!res.confirm) return
        showLoading('撤销中...')
        try {
          const r = await cloud.callFunction('apply', 'cancel', { id: this.recordId })
          if (r.code === 0) {
            showToast('已撤销，库存已恢复', 'success')
            await this.loadDetail()
          } else {
            showToast(r.msg || '撤销失败')
          }
        } catch (e) {
          showToast('操作失败')
        } finally {
          hideLoading()
        }
      }
    })
  },
})

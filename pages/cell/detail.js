// pages/cell/detail.js
const cloud = require('../../utils/cloud')
const { showToast, showLoading, hideLoading } = require('../../utils/util')
const dayjs = require('dayjs')

Page({
  data: {
    cellId: null,
    cell: null,
    createTimeStr: '',
    loading: true,
    isAdmin: false,

    // 弹窗相关
    showPopup: false,
    popupTitle: '',
    actionType: '', // 'thaw' or 'freeze'
    actionQuantity: '',
    actionRemarks: '',
    submitting: false,
  },

  onLoad(options) {
    const app = getApp()
    this.setData({
      cellId: options.id,
      isAdmin: app.globalData.isAdmin,
    })
    this.loadCellDetail()
  },

  async loadCellDetail() {
    this.setData({ loading: true })
    try {
      const res = await cloud.callFunction('cell', 'get', { id: this.data.cellId })
      if (res.code === 0) {
        // 格式化时间
        res.data.logs.forEach(log => {
          log.timeStr = dayjs(log.time).format('YYYY-MM-DD HH:mm')
        })
        this.setData({
          cell: res.data,
          createTimeStr: dayjs(res.data.create_time).format('YYYY-MM-DD HH:mm'),
        })
      } else {
        throw new Error(res.msg || '加载失败')
      }
    } catch (e) {
      showToast(e.message || '加载失败')
    } finally {
      this.setData({ loading: false })
    }
  },

  // 显示操作弹窗
  showActionPopup(e) {
    const { type } = e.currentTarget.dataset
    this.setData({
      showPopup: true,
      actionType: type,
      popupTitle: type === 'thaw' ? '复苏 (出库)' : '冻存 (入库)',
      actionQuantity: '',
      actionRemarks: '',
    })
  },

  // 关闭操作弹窗
  closeActionPopup() {
    this.setData({ showPopup: false })
  },

  onQuantityChange(e) {
    this.setData({ actionQuantity: e.detail })
  },

  onRemarksChange(e) {
    this.setData({ actionRemarks: e.detail })
  },

  // 提交出入库操作
  async submitAction() {
    if (this.data.submitting) return
    const { actionType, actionQuantity, actionRemarks, cellId } = this.data

    if (!actionQuantity || Number(actionQuantity) <= 0) {
      return showToast('请输入有效的数量')
    }

    this.setData({ submitting: true })
    showLoading('操作中...')

    try {
      const params = {
        cell_id: cellId,
        type: actionType,
        quantity: Number(actionQuantity),
        remarks: actionRemarks.trim(),
      }
      const res = await cloud.callFunction('cell', 'log', params)
      if (res.code === 0) {
        showToast('操作成功', 'success')
        this.closeActionPopup()
        this.loadCellDetail() // 重新加载数据
      } else {
        throw new Error(res.msg || '操作失败')
      }
    } catch (e) {
      hideLoading()
      showToast(e.message || '网络错误')
    } finally {
      this.setData({ submitting: false })
    }
  },

  goBack() {
    wx.navigateBack()
  },

  onPullDownRefresh() {
    this.loadCellDetail().then(() => wx.stopPullDownRefresh())
  },
})

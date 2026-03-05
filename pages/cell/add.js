// pages/cell/add.js
const cloud = require('../../utils/cloud')
const { showToast, showLoading, hideLoading } = require('../../utils/util')

Page({
  data: {
    // 表单数据
    name: '',
    passage: '',
    quantity: '',
    rack_number: '',
    box_number: '',
    remarks: '',
    
    // 存储设备选择器相关
    storages: [], // 从数据库加载的存储设备列表
    storageNames: [], // 用于选择器显示的名称数组
    storageIndex: -1, // 当前选中的存储设备索引
    
    submitting: false,
  },

  onLoad() {
    this.loadStorages()
  },

  // 加载所有存储设备，用于选择器
  async loadStorages() {
    try {
      const res = await cloud.callFunction('cell', 'getStorages', {})
      if (res.code === 0) {
        this.setData({
          storages: res.data,
          storageNames: res.data.map(s => s.name),
        })
      } else {
        throw new Error(res.msg || '加载存储设备失败')
      }
    } catch (e) {
      showToast(e.message || '加载失败')
    }
  },

  onFieldChange(e) {
    const { field } = e.currentTarget.dataset
    this.setData({ [field]: e.detail })
  },

  onStorageChange(e) {
    this.setData({ storageIndex: e.detail.value })
  },

  async submit() {
    if (this.data.submitting) return

    const { name, passage, quantity, storageIndex, storages, rack_number, box_number, remarks } = this.data
    if (!name || !passage || !quantity || storageIndex < 0 || !rack_number || !box_number) {
      return showToast('请填写所有必填项')
    }

    this.setData({ submitting: true })
    showLoading('提交中...')

    try {
      const selectedStorage = storages[storageIndex]
      const params = {
        name: name.trim(),
        passage: Number(passage),
        quantity: Number(quantity),
        storage_id: selectedStorage._id, // 存储设备ID
        position: `${selectedStorage.name} ${rack_number}-${box_number}`,
        rack_number: rack_number.trim(),
        box_number: box_number.trim(),
        remarks: remarks.trim(),
      }
      const res = await cloud.callFunction('cell', 'create', params)
      if (res.code === 0) {
        showToast('新增成功', 'success')
        setTimeout(() => wx.navigateBack(), 1500)
      } else {
        throw new Error(res.msg || '新增失败')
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
})

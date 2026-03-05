// pages/cell/index.js
const cloud = require('../../utils/cloud')
const { showToast, showLoading, hideLoading } = require('../../utils/util')

Page({
  data: {
    storages: [], // 存储设备列表，用于左侧导航
    mainActiveIndex: 0, // 左侧导航选中的索引
    activeId: null, // 右侧选中项的 id，这里我们不用，但组件需要
    
    groupedCells: [], // 按架-盒分组后的细胞列表
    loading: true,
    isAdmin: false,
  },

  onLoad(options) {
    this.loadStorages()
  },

  onShow() {
    const app = getApp()
    this.setData({ isAdmin: app.globalData.isAdmin })
  },

  // 加载所有存储设备，作为左侧导航
  async loadStorages() {
    this.setData({ loading: true })
    try {
      const res = await cloud.callFunction('cell', 'getStorages', {})
      if (res.code === 0) {
        const storages = res.data.map(s => ({ text: s.name, id: s._id }))
        this.setData({ storages })
        // 默认加载第一个存储设备下的细胞
        if (storages.length > 0) {
          this.loadCellsByLocation(storages[0].id)
        }
      } else {
        throw new Error(res.msg || '加载存储设备失败')
      }
    } catch (e) {
      showToast(e.message || '加载失败')
      this.setData({ loading: false })
    }
  },

  // 当点击左侧导航时触发
  onClickNav({ detail = {} }) {
    const newIndex = detail.index || 0
    this.setData({ mainActiveIndex: newIndex })
    const storageId = this.data.storages[newIndex].id
    this.loadCellsByLocation(storageId)
  },

  // 根据存储设备ID加载细胞，并进行分组
  async loadCellsByLocation(storageId) {
    this.setData({ loading: true, groupedCells: [] })
    try {
      const res = await cloud.callFunction('cell', 'listByLocation', { storage_id: storageId })
      if (res.code === 0) {
        this.setData({ groupedCells: this.groupCells(res.data) })
      } else {
        throw new Error(res.msg || '加载细胞列表失败')
      }
    } catch (e) {
      showToast(e.message || '加载失败')
    } finally {
      this.setData({ loading: false })
    }
  },

  // 将细胞列表按“架号-盒号”分组的辅助函数
  groupCells(cells) {
    if (!cells || cells.length === 0) return []

    const groups = {}
    cells.forEach(cell => {
      const groupName = `${cell.rack_number || 'N/A'}-${cell.box_number || 'N/A'}`
      if (!groups[groupName]) {
        groups[groupName] = {
          group_name: groupName,
          cells: [],
        }
      }
      groups[groupName].cells.push(cell)
    })

    return Object.values(groups)
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/cell/detail?id=${id}` })
  },

  goAddCell() {
    wx.navigateTo({ url: '/pages/cell/add' })
  },

  onPullDownRefresh() {
    this.loadCellList().then(() => wx.stopPullDownRefresh())
  },
})

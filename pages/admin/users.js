// pages/admin/users.js
const cloud = require('../../utils/cloud')
const { showToast, showLoading, hideLoading } = require('../../utils/util')

Page({
  data: {
    userList: [],
    loading: true,
  },

  async onLoad() {
    const app = getApp()
    if (!app.globalData.isAdmin) {
      wx.showToast({ title: '无管理员权限', icon: 'error' })
      setTimeout(() => wx.navigateBack(), 1500)
      return
    }
    await this.loadUsers()
  },

  async onShow() {
    // 每次进入页面时重新加载用户列表，确保数据是最新的
    await this.loadUsers()
  },

  async loadUsers() {
    this.setData({ loading: true })
    try {
      const res = await cloud.callFunction('user', 'listUsers', {})
      if (res.code === 0) {
        this.setData({ userList: res.data || [] })
      } else {
        showToast(res.msg || '加载失败')
      }
    } catch (e) {
      showToast('加载失败')
    } finally {
      this.setData({ loading: false })
    }
  },

  // 点击角色标签：弹出操作框
  openRoleActions(e) {
    const { id, role, name } = e.currentTarget.dataset
    if (!id) return

    const itemList = []
    // 使用一个 map 来关联选项的索引和操作的 key
    const actionMap = {}

    if (role === 'admin') {
      itemList.push('设为普通成员')
      actionMap[0] = 'toMember'
    } else {
      itemList.push('设为管理员')
      actionMap[0] = 'toAdmin'
      itemList.push('删除成员')
      actionMap[1] = 'delete'
    }

    wx.showActionSheet({
      itemList,
      success: (res) => {
        // res.tapIndex 是用户点击的按钮序号，从 0 开始
        if (res.tapIndex === undefined) return

        const actionKey = actionMap[res.tapIndex]
        if (!actionKey) return

        if (actionKey === 'toAdmin') return this.setRole(id, 'admin')
        if (actionKey === 'toMember') return this.setRole(id, 'member')
        if (actionKey === 'delete') return this.confirmDeleteById(id, name)
      },
    })
  },

  async setRole(id, newRole) {
    const current = this.data.userList.find(u => u._id === id)
    const currentRole = current ? current.role : ''

    // 降级管理员时：至少保留一个管理员
    if (currentRole === 'admin' && newRole !== 'admin') {
      const adminCount = this.data.userList.filter(user => user.role === 'admin').length
      if (adminCount <= 1) {
        showToast('至少需要保留一个管理员')
        return
      }
    }

    showLoading('更新中...')
    try {
      const res = await cloud.callFunction('user', 'setAdmin', { targetId: id, role: newRole })
      if (res.code === 0) {
        showToast('更新成功', 'success')
        this.loadUsers()
      } else {
        showToast(res.msg || '更新失败')
      }
    } catch (e) {
      console.error('更新角色失败:', e)
      showToast('网络错误')
    } finally {
      hideLoading()
    }
  },

  // 确认删除成员
  confirmDelete(e) {
    const { id, name } = e.currentTarget.dataset
    this.confirmDeleteById(id, name)
  },

  confirmDeleteById(id, name) {
    wx.showModal({
      title: '删除成员',
      content: `确定要删除「${name}」吗？该成员将无法继续使用小程序。`,
      cancelText: '取消',
      confirmText: '删除',
      confirmColor: '#DC2626',
      success: (res) => {
        if (res.confirm) {
          this.deleteUser(id)
        }
      },
    })
  },

  // 删除成员
  async deleteUser(id) {
    showLoading('删除中...')
    try {
      const res = await cloud.callFunction('user', 'deleteUser', { targetId: id })
      if (res.code === 0) {
        showToast('已删除', 'success')
        this.loadUsers()
      } else {
        showToast(res.msg || '删除失败')
      }
    } catch (e) {
      console.error('删除成员失败:', e)
      showToast('网络错误')
    } finally {
      hideLoading()
    }
  },

  onPullDownRefresh() {
    this.loadUsers().then(() => wx.stopPullDownRefresh())
  },

  // 返回上一页
  goBack() {
    wx.navigateBack()
  },

  // 新增成员
  goCreateUser() {
    wx.navigateTo({ url: '/pages/admin/user-create' })
  },
})

// pages/my/index.js
const cloud = require('../../utils/cloud')
const auth = require('../../utils/auth')
const { showToast } = require('../../utils/util')

Page({
  data: {
    userInfo: null,
    isAdmin: false,
    myApplyCount: 0,
    version: '1.0.0',
    avatarText: '用',
    showAdminActions: false,
    adminActions: [
      { name: '管理后台', key: 'admin' },
      { name: '成员管理', key: 'users' },
      { name: '新增成员', key: 'createUser' },
    ],
  },

  async onShow() {
    const app = getApp()
    const userInfo = app.globalData.userInfo
    this.setData({
      userInfo: userInfo,
      isAdmin: app.globalData.isAdmin,
      avatarText: this.getAvatarText(userInfo),
    })
    if (!userInfo) {
      await this.login()
    }
    this.loadStats()
  },

  // 获取头像文字
  getAvatarText(userInfo) {
    if (!userInfo) return '用'
    const name = userInfo.real_name || userInfo.nick || '用户'
    return name.charAt(0)
  },

  async login() {
    const res = await auth.ensureLogin()
    if (res) {
      this.setData({
        userInfo: res,
        isAdmin: res.role === 'admin',
        avatarText: this.getAvatarText(res),
      })
    }
  },

  async loadStats() {
    try {
      const res = await cloud.callFunction('apply', 'myList', { pageSize: 1 })
      this.setData({ myApplyCount: res.total || 0 })
    } catch (e) {}
  },

  // 跳转修改资料
  goProfile() {
    wx.navigateTo({ url: '/pages/my/profile' })
  },

  // 跳转我的记录
  goMyRecord() {
    wx.switchTab({ url: '/pages/record/index' })
  },

  // 跳转管理后台
  goAdmin() {
    wx.navigateTo({ url: '/pages/admin/index' })
  },

  // 点击“管理员/成员”标签的管理入口
  openRoleActions() {
    if (!this.data.isAdmin) return
    this.setData({ showAdminActions: true })
  },

  closeAdminActions() {
    this.setData({ showAdminActions: false })
  },

  onSelectAdminAction(e) {
    const action = e.detail
    this.setData({ showAdminActions: false })
    if (!action || !action.key) return
    if (action.key === 'admin') return this.goAdmin()
    if (action.key === 'users') return wx.navigateTo({ url: '/pages/admin/users' })
    if (action.key === 'createUser') return wx.navigateTo({ url: '/pages/admin/user-create' })
  },

  // 退出登录
  logout() {
    wx.showModal({
      title: '退出登录',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          auth.logout()
          this.setData({ userInfo: null, isAdmin: false })
          showToast('已退出登录')
          // 跳转到登录页
          setTimeout(() => {
            wx.reLaunch({ url: '/pages/login/index' })
          }, 1500)
        }
      }
    })
  },
})

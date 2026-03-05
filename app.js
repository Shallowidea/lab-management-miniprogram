// app.js
const cloud = require('./utils/cloud')

App({
  globalData: {
    userInfo: null,       // 当前登录用户信息
    isAdmin: false,       // 是否管理员
    cartList: [],         // 申请清单（购物车）
    notice: null,         // 最新公告
  },

  onLaunch() {
    // 初始化云开发
    cloud.init()

    // 检查更新
    const updateManager = wx.getUpdateManager()
    updateManager.onUpdateReady(() => {
      wx.showModal({
        title: '更新提示',
        content: '新版本已准备好，是否重启应用？',
        success(res) {
          if (res.confirm) updateManager.applyUpdate()
        }
      })
    })

    // 静默登录（不强制跳转）
    this.silentLogin()
  },

  onShow() {
    // 刷新购物车角标
    this.refreshCartBadge()
  },

  // 静默登录（不强制跳转）
  async silentLogin() {
    try {
      console.log('开始静默登录检查...')
      
      // 1. 检查本地token
      const token = wx.getStorageSync('token')
      if (!token) {
        console.log('没有本地token')
        return
      }

      // 2. 检查本地用户信息
      const localUserInfo = wx.getStorageSync('userInfo')
      if (localUserInfo) {
        console.log('使用本地存储的用户信息：', localUserInfo)
        const hydrated = await this._hydrateUser(localUserInfo)
        this.globalData.userInfo = hydrated
        this.globalData.isAdmin = hydrated.role === 'admin'
        wx.setStorageSync('userInfo', hydrated)
        return
      }

      // 3. 尝试从云端获取用户信息
      const res = await cloud.callFunction('user', 'getInfo', {})
      if (res.code === 0) {
        console.log('从云端获取用户信息成功：', res.data)
        const hydrated = await this._hydrateUser(res.data)
        this.globalData.userInfo = hydrated
        this.globalData.isAdmin = hydrated.role === 'admin'
        // 保存到本地存储
        wx.setStorageSync('userInfo', hydrated)
      } else {
        console.log('云端用户信息获取失败，清除本地token')
        wx.removeStorageSync('token')
        wx.removeStorageSync('userInfo')
      }
    } catch (e) {
      console.log('静默登录失败', e)
      // 不清除token，可能是网络问题
    }
  },

  async _hydrateUser(user) {
    const u = { ...(user || {}) }
    // 统一：avatar 存 fileID；avatarUrl 存展示用临时链接/外链
    if (typeof u.avatarUrl !== 'string') u.avatarUrl = ''
    if (u.avatar && typeof u.avatar === 'string') {
      if (u.avatar.startsWith('cloud://')) {
        try {
          const list = await cloud.getTempFileURL([u.avatar])
          const url = list && list[0] && list[0].tempFileURL
          if (url) u.avatarUrl = url
        } catch (e) {}
      } else if (/^https?:\/\//.test(u.avatar)) {
        u.avatarUrl = u.avatar
        u.avatar = ''
      }
    }
    return u
  },

  // 检查是否需要登录（供页面调用）
  checkLoginRequired() {
    return !this.globalData.userInfo
  },

  // 刷新购物车角标
  refreshCartBadge() {
    const cart = wx.getStorageSync('cartList') || []
    this.globalData.cartList = cart
    if (cart.length > 0) {
      wx.setTabBarBadge({ index: 1, text: String(cart.length) })
    } else {
      wx.removeTabBarBadge({ index: 1 })
    }
  },

  // 更新购物车
  updateCart(cartList) {
    this.globalData.cartList = cartList
    wx.setStorageSync('cartList', cartList)
    this.refreshCartBadge()
  },
})

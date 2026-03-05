// utils/auth.js - 登录授权

const cloud = require('./cloud')

async function hydrateUser(user) {
  const u = { ...(user || {}) }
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
}

/**
 * 确保已登录（未登录则引导登录）
 * 返回用户信息，失败返回 null
 */
async function ensureLogin() {
  const app = getApp()
  if (app.globalData.userInfo) return app.globalData.userInfo

  try {
    const res = await cloud.callFunction('user', 'login', {})
    if (res.code === 0) {
      const user = await hydrateUser(res.data)
      app.globalData.userInfo = user
      app.globalData.isAdmin = user.role === 'admin'
      wx.setStorageSync('token', user._id)
      wx.setStorageSync('userInfo', user)
      return user
    }
    return null
  } catch (e) {
    console.error('登录失败', e)
    return null
  }
}

/**
 * 检查是否管理员
 */
function isAdmin() {
  const app = getApp()
  return app.globalData.isAdmin === true
}

/**
 * 退出登录
 */
function logout() {
  const app = getApp()
  app.globalData.userInfo = null
  app.globalData.isAdmin = false
  wx.removeStorageSync('token')
}

module.exports = { ensureLogin, isAdmin, logout }

// pages/my/profile.js
const cloud = require('../../utils/cloud')
const { showToast, showLoading, hideLoading } = require('../../utils/util')

Page({
  data: {
    avatarLocalPath: '',
    avatarPreview: '',
    userAvatar: '',
    nick: '',
    real_name: '',
    phone: '',
    department: '',
    submitting: false,
  },

  onLoad() {
    const app = getApp()
    const userInfo = app.globalData.userInfo
    if (userInfo) {
      this.setData({
        userAvatar: userInfo.avatarUrl || '',
        nick: userInfo.nick || '',
        real_name: userInfo.real_name || '',
        phone: userInfo.phone || '',
        department: userInfo.department || ''
      })
    }
  },

  onNickInput(e)     { this.setData({ nick: e.detail }) },
  onNickNameNativeInput(e) { this.setData({ nick: (e.detail && e.detail.value) ? e.detail.value : e.detail }) },
  onRealNameInput(e) { this.setData({ real_name: e.detail }) },
  onPhoneInput(e)    { this.setData({ phone: e.detail }) },
  onDepartmentInput(e) { this.setData({ department: e.detail }) },

  onChooseAvatar(e) {
    const { avatarUrl } = e.detail
    this.setData({
      avatarLocalPath: avatarUrl,
      avatarPreview: avatarUrl,
    })
  },

  async save() {
    const { avatarLocalPath, nick, real_name, phone, department } = this.data
    if (!nick.trim()) { showToast('请填写昵称'); return }
    
    this.setData({ submitting: true })
    showLoading('保存中...')
    
    try {
      let avatarFileID
      if (avatarLocalPath) {
        const ext = this._guessImageExt(avatarLocalPath)
        const cloudPath = `avatars/${Date.now()}_${Math.random().toString(16).slice(2)}${ext}`
        avatarFileID = await cloud.uploadFile(avatarLocalPath, cloudPath)
      }

      const res = await cloud.callFunction('user', 'updateInfo', { 
        nick: nick.trim(), 
        real_name: real_name.trim(),
        phone: phone.trim(),
        department: department.trim(),
        ...(avatarFileID ? { avatar: avatarFileID } : {})
      })
      
      if (res.code === 0) {
        // 更新全局用户信息
        const app = getApp()
        let updatedUserInfo = { 
          ...app.globalData.userInfo, 
          nick: nick.trim(), 
          real_name: real_name.trim(),
          phone: phone.trim(),
          department: department.trim(),
          ...(avatarFileID ? { avatar: avatarFileID } : {})
        }
        updatedUserInfo = await this._hydrateUser(updatedUserInfo)
        app.globalData.userInfo = updatedUserInfo
        
        // 更新本地存储
        wx.setStorageSync('userInfo', updatedUserInfo)
        
        showToast('保存成功', 'success')
        setTimeout(() => wx.navigateBack(), 800)
      } else {
        showToast(res.msg || '保存失败')
      }
    } catch (e) {
      console.error('保存失败:', e)
      showToast('网络错误，请重试')
    } finally {
      hideLoading()
      this.setData({ submitting: false })
    }
  },

  _guessImageExt(path) {
    const lower = String(path || '').toLowerCase()
    if (lower.endsWith('.png')) return '.png'
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return '.jpg'
    if (lower.endsWith('.webp')) return '.webp'
    return '.png'
  },

  async _hydrateUser(user) {
    const u = { ...(user || {}) }
    if (typeof u.avatarUrl !== 'string') u.avatarUrl = ''
    if (u.avatar && typeof u.avatar === 'string' && u.avatar.startsWith('cloud://')) {
      try {
        const list = await cloud.getTempFileURL([u.avatar])
        const url = list && list[0] && list[0].tempFileURL
        if (url) u.avatarUrl = url
      } catch (e) {}
    }
    return u
  },
})

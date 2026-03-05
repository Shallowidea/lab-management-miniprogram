const cloud = require('../../utils/cloud')
const { showToast, showLoading, hideLoading } = require('../../utils/util')

Page({
  data: {
    realName: '',
    phone: '',
    department: '',
    role: 'member',
    submitting: false,
    createdUser: null, // 用于存储创建后的用户信息和邀请码
  },

  onRealName(e) {
    const value = (e && e.detail && e.detail.value !== undefined) ? e.detail.value : e.detail
    this.setData({ realName: value })
  },

  onPhone(e) {
    const value = (e && e.detail && e.detail.value !== undefined) ? e.detail.value : e.detail
    this.setData({ phone: value })
  },

  onDepartment(e) {
    const value = (e && e.detail && e.detail.value !== undefined) ? e.detail.value : e.detail
    this.setData({ department: value })
  },

  onRole(e) {
    this.setData({ role: e.detail })
  },

  async submit() {
    const { realName, phone, department, role, submitting } = this.data
    if (submitting) return
    if (!realName || !String(realName).trim()) return showToast('请输入真实姓名')
    const phoneStr = String(phone || '').trim()

    this.setData({ submitting: true, createdUser: null }) // 重置之前的创建结果
    showLoading('创建中...')
    try {
      const res = await cloud.callFunction('user', 'adminCreateUser', {
        real_name: String(realName).trim(),
        phone: phoneStr,
        department: String(department || '').trim(),
        role,
      })
      if (res.code === 0) {
        showToast('创建成功', 'success')
        this.setData({ createdUser: res.data })
      } else {
        showToast(res.msg || '创建失败')
      }
    } catch (e) {
      console.error('新增成员失败:', e)
      showToast(e.message || '网络错误')
    } finally {
      hideLoading()
      this.setData({ submitting: false })
    }
  },

  copyInviteCode() {
    const code = this.data.createdUser ? this.data.createdUser.invite_code : ''
    if (!code) return
    wx.setClipboardData({
      data: code,
      success: () => showToast('已复制', 'success'),
    })
  },

  saveQr() {
    const { qrUrl } = this.data
    if (!qrUrl) return
    showLoading('保存中...')
    wx.downloadFile({
      url: qrUrl,
      success: (res) => {
        const filePath = res.tempFilePath
        wx.saveImageToPhotosAlbum({
          filePath,
          success: () => showToast('已保存', 'success'),
          fail: () => showToast('保存失败'),
          complete: () => hideLoading(),
        })
      },
      fail: () => {
        hideLoading()
        showToast('下载失败')
      },
    })
  },

  goBack() {
    wx.navigateBack()
  },
})


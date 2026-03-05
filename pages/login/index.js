// pages/login/index.js
const cloud = require('../../utils/cloud')
const { showToast, showLoading, hideLoading } = require('../../utils/util')

Page({
    data: {
        avatarPreview: '',
        nickname: '',
        inviteOrRegCode: '', // 邀请码/注册密码
        submitting: false,
        checking: true,
        isExistingUser: false,
        existingUser: null,
    },

    async onLoad(options) {
        console.log('登录页面加载')
        const app = getApp()
        if (app.globalData.userInfo) {
            console.log('用户已登录，跳转首页')
            this.redirectToHome()
            return
        }

        // 扫码进入：scene 为 invite_code，自动绑定
        const scene = options && options.scene ? decodeURIComponent(options.scene) : ''
        if (scene) {
            try {
                showLoading('绑定中...')
                const bindRes = await cloud.callFunction('user', 'bindInvite', { invite_code: scene })
                hideLoading()
                if (bindRes && (bindRes.code === 0 || bindRes.code === 1) && bindRes.data) {
                    // 绑定成功后直接一键登录
                    return this.quickLogin()
                }
                showToast((bindRes && bindRes.msg) ? bindRes.msg : '绑定失败')
            } catch (e) {
                hideLoading()
                console.error('扫码绑定失败:', e)
                showToast('绑定失败')
            }
        }

        // 检查当前微信 openid 是否已有用户（避免重复注册）
        try {
            this.setData({ checking: true })
            const res = await cloud.callFunction('user', 'getInfo', {})
            if (res && res.code === 0 && res.data) {
                const user = await this._hydrateUser(res.data)
                this.setData({
                    isExistingUser: true,
                    existingUser: user,
                    checking: false,
                })
            } else {
                this.setData({ checking: false, isExistingUser: false, existingUser: null })
            }
        } catch (e) {
            console.log('检测已有用户失败:', e)
            this.setData({ checking: false, isExistingUser: false, existingUser: null })
        }
    },

    // 选择头像
    onChooseAvatar(e) {
        const { avatarUrl } = e.detail
        this.setData({
            avatarPreview: avatarUrl,
        })
    },

    // 输入昵称
    onNickNameInput(e) {
        const value = (e.detail && e.detail.value !== undefined) ? e.detail.value : e.detail
        this.setData({
            nickname: value,
        })
    },

    // 输入邀请码/注册密码
    onCodeInput(e) {
        const value = (e && e.detail && e.detail.value !== undefined) ? e.detail.value : e.detail
        this.setData({ inviteOrRegCode: value.toUpperCase() })
    },

    // 已注册用户一键登录（不重复填写注册信息）
    async quickLogin() {
        if (this.data.submitting) return

        this.setData({ submitting: true })
        showLoading('登录中...')

        try {
            // 使用 login 动作刷新 last_login，并确保账号存在
            const result = await cloud.callFunction('user', 'login', {})
            if (!result || (result.code !== 0 && result.code !== 1) || !result.data) {
                throw new Error(result && result.msg ? result.msg : '登录失败')
            }

            const user = await this._hydrateUser(result.data)
            const app = getApp()
            app.globalData.userInfo = user
            app.globalData.isAdmin = user.role === 'admin'
            wx.setStorageSync('token', user._id)
            wx.setStorageSync('userInfo', user)

            hideLoading()
            showToast('登录成功', 'success')
            setTimeout(() => this.redirectToHome(), 500)
        } catch (e) {
            console.error('一键登录失败：', e)
            hideLoading()
            showToast(e.message || '网络错误，请重试')
        } finally {
            this.setData({ submitting: false })
        }
    },

    // 统一登录/注册
    async submitLogin(e) {
        if (this.data.isExistingUser) {
            // 安全兜底：已有用户默认走 quickLogin，避免重复注册
            return this.quickLogin()
        }

        const { avatarPreview, nickname, inviteOrRegCode } = this.data
        const formNickname = e && e.detail && e.detail.value ? e.detail.value.nickname : ''
        const finalNickname = (formNickname || nickname || '').trim()

        if (!avatarPreview) {
            return showToast('请选择头像')
        }
        if (!finalNickname) {
            return showToast('请输入昵称')
        }
        if (!inviteOrRegCode) {
            return showToast('请输入邀请码或注册密码')
        }

        this.setData({ submitting: true })
        showLoading('登录中...')

        try {
            const result = await cloud.callFunction('user', 'login', {
                inviteOrRegCode,
                userInfo: {
                    nickName: finalNickname,
                    avatarUrl: avatarPreview,
                },
            })

            if (!result || (result.code !== 0 && result.code !== 1)) {
                throw new Error(result && result.msg ? result.msg : '登录失败')
            }

            const user = await this._hydrateUser(result.data)
            const app = getApp()
            app.globalData.userInfo = user
            app.globalData.isAdmin = user.role === 'admin'

            wx.setStorageSync('token', user._id)
            wx.setStorageSync('userInfo', user)

            hideLoading()
            showToast('登录成功', 'success')
            setTimeout(() => this.redirectToHome(), 800)
        } catch (e) {
            console.error('登录失败：', e)
            hideLoading()
            showToast(e.message || '网络错误，请重试')
        } finally {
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

    // 跳转到首页
    redirectToHome() {
        wx.switchTab({
            url: '/pages/home/index'
        })
    },
})
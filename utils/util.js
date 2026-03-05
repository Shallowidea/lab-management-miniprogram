// utils/util.js - 通用工具函数

/**
 * 格式化时间
 */
function formatTime(date) {
  if (!date) return ''
  if (typeof date === 'string') date = new Date(date)
  if (typeof date === 'number') date = new Date(date)
  const pad = n => String(n).padStart(2, '0')
  const y = date.getFullYear()
  const mo = pad(date.getMonth() + 1)
  const d = pad(date.getDate())
  const h = pad(date.getHours())
  const mi = pad(date.getMinutes())
  return `${y}-${mo}-${d} ${h}:${mi}`
}

/**
 * 格式化日期（仅日期）
 */
function formatDate(date) {
  if (!date) return ''
  if (typeof date === 'string') date = new Date(date)
  if (typeof date === 'number') date = new Date(date)
  const pad = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * 相对时间（如：刚刚、5分钟前）
 */
function fromNow(date) {
  if (!date) return ''
  if (typeof date === 'string') date = new Date(date)
  if (typeof date === 'number') date = new Date(date)
  const now = Date.now()
  const diff = now - date.getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  if (diff < 2592000000) return `${Math.floor(diff / 86400000)}天前`
  return formatDate(date)
}

/**
 * 申请状态文字和样式
 */
function getStatusInfo(status) {
  const map = {
    pending:  { text: '待审核', className: 'tag-pending',  icon: '⏳' },
    approved: { text: '已通过', className: 'tag-approved', icon: '✅' },
    rejected: { text: '已拒绝', className: 'tag-rejected', icon: '❌' },
    done:     { text: '已完成', className: 'tag-done',     icon: '📦' },
  }
  return map[status] || { text: '未知', className: '', icon: '' }
}

/**
 * 库存状态
 */
function getStockStatus(stock, warningStock) {
  if (stock <= 0) return { text: '已耗尽', className: 'stock-danger' }
  if (stock <= warningStock) return { text: '库存不足', className: 'stock-warning' }
  return { text: '库存充足', className: 'stock-normal' }
}

/**
 * 显示 Toast
 */
function showToast(title, icon = 'none', duration = 2000) {
  wx.showToast({ title, icon, duration })
}

/**
 * 显示加载中
 */
function showLoading(title = '加载中...') {
  wx.showLoading({ title, mask: true })
}

/**
 * 隐藏加载中
 */
function hideLoading() {
  wx.hideLoading()
}

module.exports = {
  formatTime,
  formatDate,
  fromNow,
  getStatusInfo,
  getStockStatus,
  showToast,
  showLoading,
  hideLoading,
}

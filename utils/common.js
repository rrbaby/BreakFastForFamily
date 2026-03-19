// utils/common.js

/**
 * 格式化时间
 * @param {Date|String} time - 时间对象或字符串
 * @returns {String} 格式化后的时间字符串 MM/DD HH:mm
 */
function formatTime(time) {
  if (!time) return ''
  const date = new Date(time)
  const month = date.getMonth() + 1
  const day = date.getDate()
  const hour = date.getHours().toString().padStart(2, '0')
  const minute = date.getMinutes().toString().padStart(2, '0')
  return `${month}/${day} ${hour}:${minute}`
}

/**
 * 获取订单状态文本
 * @param {String} status - 订单状态
 * @returns {String} 状态文本
 */
function getStatusText(status) {
  const statusMap = {
    'pending': '待接单',
    'preparing': '已确认',
    'completed': '已完成',
    'cancelled': '已撤销',
    'rejected': '已退回'
  }
  return statusMap[status] || status
}

/**
 * 生成安全的文件名
 * @param {String} prefix - 文件前缀
 * @returns {String} 文件名
 */
function generateFileName(prefix = '') {
  const timestamp = Date.now()
  const random = Math.random().toString(36).substring(2, 11)
  return prefix ? `${prefix}-${timestamp}-${random}` : `${timestamp}-${random}`
}

/**
 * 判断是否为管理员
 * @param {String} openId - 用户 openId
 * @param {Array} adminOpenIds - 管理员 openId 列表
 * @returns {Boolean}
 */
function isAdmin(openId, adminOpenIds) {
  if (!openId || !adminOpenIds || !Array.isArray(adminOpenIds)) {
    return false
  }
  return adminOpenIds.includes(openId)
}

/**
 * 显示错误提示
 * @param {String} message - 错误信息
 */
function showError(message) {
  wx.showToast({
    title: message || '操作失败',
    icon: 'none'
  })
}

/**
 * 显示成功提示
 * @param {String} message - 成功信息
 */
function showSuccess(message) {
  wx.showToast({
    title: message || '操作成功',
    icon: 'success'
  })
}

module.exports = {
  formatTime,
  getStatusText,
  generateFileName,
  isAdmin,
  showError,
  showSuccess
}

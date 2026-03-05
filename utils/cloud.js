// utils/cloud.js - 云开发工具封装

const ENV_ID = 'cloud1-9gvxmqfa7f7aa517' // 替换为你的云开发环境ID

let inited = false

/**
 * 初始化云开发
 */
function init() {
  if (inited) return
  wx.cloud.init({
    env: ENV_ID,
    traceUser: true,
  })
  inited = true
  console.log('CloudBase 初始化完成')
}

/**
 * 调用云函数（统一封装）
 * @param {string} name  云函数名
 * @param {string} action 操作名
 * @param {object} data   参数
 */
async function callFunction(name, action, data = {}) {
  try {
    const res = await wx.cloud.callFunction({
      name,
      data: { action, ...data },
    })
    return res.result
  } catch (e) {
    console.error(`云函数 ${name}/${action} 调用失败:`, e)
    throw e
  }
}

/**
 * 上传文件到云存储
 * @param {string} filePath 本地文件路径
 * @param {string} cloudPath 云端路径
 */
async function uploadFile(filePath, cloudPath) {
  const res = await wx.cloud.uploadFile({ filePath, cloudPath })
  return res.fileID
}

/**
 * 获取临时访问链接
 * @param {string[]} fileIDs 云存储fileID数组
 */
async function getTempFileURL(fileIDs) {
  const res = await wx.cloud.getTempFileURL({ fileList: fileIDs })
  return res.fileList
}

module.exports = { init, callFunction, uploadFile, getTempFileURL }

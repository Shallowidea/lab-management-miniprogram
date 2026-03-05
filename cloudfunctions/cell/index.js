const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action, params } = event
  const openid = cloud.getWXContext().OPENID

  switch (action) {
    case 'list':
      return listCells(openid, params)
    case 'get':
      return getCell(openid, params)
    case 'create':
      return createCell(openid, event)
    case 'update':
      return updateCell(openid, params)
    case 'log':
      return logCellActivity(openid, params)
    case 'getStorages':
      return getStorages()
    case 'listByLocation':
      return listByLocation(openid, event)
    default:
      return { code: -1, msg: '未知操作' }
  }
}

// 检查是否管理员
async function isAdmin(openid) {
  const { data } = await db.collection('users').where({ openid }).get()
  return data.length > 0 && data[0].role === 'admin'
}

// 获取所有存储设备列表
async function getStorages() {
  try {
    const { data } = await db.collection('storages').get()
    return { code: 0, data }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 按位置列出细胞
async function listByLocation(openid, { storage_id }) {
  if (!storage_id) return { code: 400, msg: '缺少存储设备ID' }
  try {
    const { data } = await db.collection('cells')
      .where({ storage_id })
      .orderBy('rack_number', 'asc')
      .orderBy('box_number', 'asc')
      .get()
    return { code: 0, data }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 获取细胞列表
async function listCells(openid, params) {
  try {
    const { data } = await db.collection('cells').orderBy('create_time', 'desc').get()
    return { code: 0, data }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 获取单个细胞详情
async function getCell(openid, { id }) {
  try {
    const { data } = await db.collection('cells').doc(id).get()
    const logsRes = await db.collection('cell_logs').where({ cell_id: id }).orderBy('time', 'desc').get()
    data.logs = logsRes.data
    return { code: 0, data }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 新增细胞冻存
async function createCell(openid, params) {
  if (!await isAdmin(openid)) return { code: 403, msg: '无权限' }
  try {
    const { name, passage, quantity, storage_id, position, rack_number, box_number, remarks } = params
    const { data: user } = await db.collection('users').where({ openid }).get()

    const newCell = {
      name,
      passage: Number(passage) || 0,
      quantity: Number(quantity) || 0,
      storage_id,
      position,
      rack_number,
      box_number,
      remarks: remarks || '',
      creator_id: openid,
      creator_name: user[0].real_name || user[0].nick,
      create_time: db.serverDate(),
      last_update_time: db.serverDate(),
    }
    const res = await db.collection('cells').add({ data: newCell })
    return { code: 0, data: { _id: res._id } }
  } catch (e) {
    console.error('createCell failed:', e)
    return { code: -1, msg: e.message }
  }
}

// 更新细胞信息
async function updateCell(openid, params) {
  if (!await isAdmin(openid)) return { code: 403, msg: '无权限' }
  try {
    const { id, ...updateData } = params
    updateData.last_update_time = db.serverDate()
    await db.collection('cells').doc(id).update({ data: updateData })
    return { code: 0 }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 记录细胞出入库
async function logCellActivity(openid, params) {
  try {
    const { cell_id, type, quantity, remarks } = params // type: 'thaw' (复苏) or 'freeze' (冻存)
    if (!cell_id || !type || !quantity) return { code: 400, msg: '参数不完整' }

    const { data: user } = await db.collection('users').where({ openid }).get()
    const { data: cell } = await db.collection('cells').doc(cell_id).get()

    const change = type === 'thaw' ? -Number(quantity) : Number(quantity)
    if (cell.quantity + change < 0) {
      return { code: 400, msg: '库存不足，无法复苏' }
    }

    // 1. 更新细胞库存
    await db.collection('cells').doc(cell_id).update({
      data: {
        quantity: _.inc(change),
        last_update_time: db.serverDate(),
      }
    })

    // 2. 添加操作日志
    await db.collection('cell_logs').add({
      data: {
        cell_id,
        cell_name: cell.name,
        type,
        quantity: Number(quantity),
        remarks: remarks || '',
        operator_id: openid,
        operator_name: user[0].real_name || user[0].nick,
        time: db.serverDate(),
      }
    })

    return { code: 0 }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

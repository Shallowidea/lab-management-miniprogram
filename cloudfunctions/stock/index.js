// 云函数：stock
// 负责入库、库存调整、日志查询（仅管理员）

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  switch (action) {
    case 'in':      return stockIn(openid, event)
    case 'adjust':  return adjust(openid, event)
    case 'logs':    return logs(openid, event)
    case 'warning': return getWarning(openid)
    default: return { code: -1, msg: '未知操作' }
  }
}

// 检查管理员权限
async function checkAdmin(openid) {
  const { data } = await db.collection('users').where({ openid }).get()
  return data.length > 0 && data[0].role === 'admin'
}

// 入库
async function stockIn(openid, event) {
  try {
    if (!await checkAdmin(openid)) return { code: 403, msg: '无权限' }

    const { reagent_id, qty, note } = event
    if (!reagent_id || !qty || qty <= 0) return { code: 400, msg: '参数错误' }

    const { data: r } = await db.collection('reagents').doc(reagent_id).get()
    const { data: users } = await db.collection('users').where({ openid }).get()
    const user = users[0]
    const beforeStock = r.stock
    const afterStock = beforeStock + Number(qty)

    await db.collection('reagents').doc(reagent_id).update({
      data: { stock: _.inc(Number(qty)), update_time: db.serverDate() }
    })

    await db.collection('inventory_logs').add({
      data: {
        reagent_id,
        reagent_name: r.name,
        type: 'in',
        qty: Number(qty),
        before_stock: beforeStock,
        after_stock: afterStock,
        operator_id: openid,
        operator_name: user.real_name || user.nick,
        note: note || '',
        log_time: db.serverDate(),
      }
    })

    return { code: 0, after_stock: afterStock }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 库存调整（直接设定为某个值）
async function adjust(openid, event) {
  try {
    if (!await checkAdmin(openid)) return { code: 403, msg: '无权限' }

    const { reagent_id, new_stock, note } = event
    if (!reagent_id || new_stock === undefined || new_stock < 0) return { code: 400, msg: '参数错误' }

    const { data: r } = await db.collection('reagents').doc(reagent_id).get()
    const { data: users } = await db.collection('users').where({ openid }).get()
    const user = users[0]
    const beforeStock = r.stock

    await db.collection('reagents').doc(reagent_id).update({
      data: { stock: Number(new_stock), update_time: db.serverDate() }
    })

    await db.collection('inventory_logs').add({
      data: {
        reagent_id,
        reagent_name: r.name,
        type: 'adjust',
        qty: Number(new_stock) - beforeStock,
        before_stock: beforeStock,
        after_stock: Number(new_stock),
        operator_id: openid,
        operator_name: user.real_name || user.nick,
        note: note || '手动调整',
        log_time: db.serverDate(),
      }
    })

    return { code: 0 }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 库存日志查询
async function logs(openid, event) {
  try {
    if (!await checkAdmin(openid)) return { code: 403, msg: '无权限' }

    const { reagent_id, page = 1, pageSize = 30 } = event
    let query = db.collection('inventory_logs')
    if (reagent_id) {
      query = query.where({ reagent_id })
    }

    const total = await query.count()
    const { data } = await query
      .orderBy('log_time', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get()

    return { code: 0, data, total: total.total }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 获取库存预警列表
async function getWarning(openid) {
  try {
    const { data } = await db.collection('reagents')
      .where({
        deleted: _.neq(true),
        stock: _.lte(db.command.field('warning_stock'))
      })
      .orderBy('stock', 'asc')
      .get()
    return { code: 0, data }
  } catch (e) {
    // 云数据库不支持字段间比较，改用全量查询后过滤
    try {
      const { data: all } = await db.collection('reagents')
        .where({ deleted: _.neq(true) })
        .get()
      const warned = all.filter(r => r.stock <= (r.warning_stock || 1))
      return { code: 0, data: warned }
    } catch (e2) {
      return { code: -1, msg: e2.message }
    }
  }
}

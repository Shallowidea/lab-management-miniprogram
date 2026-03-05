// 云函数：apply
// 负责领用申请的提交、查询、审批（预留）和库存操作

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  switch (action) {
    case 'submit':   return submit(openid, event)
    case 'myList':   return myList(openid, event)
    case 'allList':  return allList(openid, event)
    case 'detail':   return detail(openid, event)
    case 'cancel':   return cancel(openid, event)
    default: return { code: -1, msg: '未知操作' }
  }
}

// 提交领用记录（无需审批，直接记录并扣库存）
async function submit(openid, event) {
  try {
    const { items, purpose, project } = event
    // items: [{ reagent_id, reagent_name, spec, unit, qty }]
    if (!items || !items.length) return { code: 400, msg: '申请清单不能为空' }
    if (!purpose) return { code: 400, msg: '请填写用途' }

    // 获取用户信息
    const { data: users } = await db.collection('users').where({ openid }).get()
    if (!users.length) return { code: 401, msg: '请先登录' }
    const user = users[0]

    // 事务：逐个扣减库存
    for (const item of items) {
      const reagent = await db.collection('reagents').doc(item.reagent_id).get()
      if (reagent.data.stock < item.qty) {
        return { code: 400, msg: `${item.reagent_name} 库存不足（当前剩余 ${reagent.data.stock} ${reagent.data.unit}）` }
      }
    }

    // 创建申请记录
    const now = db.serverDate()
    const recordRes = await db.collection('apply_records').add({
      data: {
        items,
        purpose,
        project: project || '',
        applicant_id: openid,
        applicant_name: user.real_name || user.nick,
        applicant_avatar: user.avatar || '',
        status: 'done',  // 直接完成（无需审批模式）
        apply_time: now,
        handle_time: now,
      }
    })

    // 扣减库存 + 写库存日志
    for (const item of items) {
      // 先查当前库存
      const { data: r } = await db.collection('reagents').doc(item.reagent_id).get()
      const beforeStock = r.stock
      const afterStock = beforeStock - item.qty

      // 扣减
      await db.collection('reagents').doc(item.reagent_id).update({
        data: {
          stock: _.inc(-item.qty),
          update_time: db.serverDate(),
        }
      })

      // 写日志
      await db.collection('inventory_logs').add({
        data: {
          reagent_id: item.reagent_id,
          reagent_name: item.reagent_name,
          type: 'out',
          qty: -item.qty,
          before_stock: beforeStock,
          after_stock: afterStock,
          operator_id: openid,
          operator_name: user.real_name || user.nick,
          ref_id: recordRes._id,
          log_time: now,
        }
      })
    }

    return { code: 0, id: recordRes._id }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 我的申请记录
async function myList(openid, event) {
  try {
    const { page = 1, pageSize = 20 } = event
    const query = db.collection('apply_records').where({ applicant_id: openid })
    const total = await query.count()
    const { data } = await query
      .orderBy('apply_time', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get()
    return { code: 0, data, total: total.total }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 全部申请记录（仅管理员）
async function allList(openid, event) {
  try {
    const { data: users } = await db.collection('users').where({ openid }).get()
    if (!users.length || users[0].role !== 'admin') return { code: 403, msg: '无权限' }

    const { page = 1, pageSize = 20, keyword } = event
    let query = db.collection('apply_records')

    if (keyword) {
      const reg = db.RegExp({ regexp: keyword, options: 'i' })
      query = query.where({
        _: _.or([
          { applicant_name: reg },
          { purpose: reg },
          { project: reg },
        ])
      })
    }

    const total = await query.count()
    const { data } = await query
      .orderBy('apply_time', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get()
    return { code: 0, data, total: total.total }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 查看单条记录详情
async function detail(openid, event) {
  try {
    const res = await db.collection('apply_records').doc(event.id).get()
    return { code: 0, data: res.data }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 撤销申请（仅当天，恢复库存）
async function cancel(openid, event) {
  try {
    const record = await db.collection('apply_records').doc(event.id).get()
    if (record.data.applicant_id !== openid) return { code: 403, msg: '无权限' }

    // 检查是否当天
    const applyTime = new Date(record.data.apply_time)
    const now = new Date()
    const isSameDay = applyTime.toDateString() === now.toDateString()
    if (!isSameDay) return { code: 400, msg: '仅支持撤销当天的记录' }

    const { data: users } = await db.collection('users').where({ openid }).get()
    const user = users[0]

    // 恢复库存
    for (const item of record.data.items) {
      const { data: r } = await db.collection('reagents').doc(item.reagent_id).get()
      const beforeStock = r.stock
      await db.collection('reagents').doc(item.reagent_id).update({
        data: { stock: _.inc(item.qty), update_time: db.serverDate() }
      })
      await db.collection('inventory_logs').add({
        data: {
          reagent_id: item.reagent_id,
          reagent_name: item.reagent_name,
          type: 'adjust',
          qty: item.qty,
          before_stock: beforeStock,
          after_stock: beforeStock + item.qty,
          operator_id: openid,
          operator_name: user.real_name || user.nick,
          ref_id: event.id,
          note: '撤销领用，恢复库存',
          log_time: db.serverDate(),
        }
      })
    }

    // 标记已撤销
    await db.collection('apply_records').doc(event.id).update({
      data: { status: 'cancelled', handle_time: db.serverDate() }
    })

    return { code: 0 }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

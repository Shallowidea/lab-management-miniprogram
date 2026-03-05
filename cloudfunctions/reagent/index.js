// 云函数：reagent
// 负责试剂/耗材的增删改查

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  switch (action) {
    case 'list':    return list(event)
    case 'detail':  return detail(event)
    case 'add':     return add(openid, event)
    case 'update':  return update(openid, event)
    case 'delete':  return remove(openid, event)
    case 'categories': return categories()
    default: return { code: -1, msg: '未知操作' }
  }
}

// 获取试剂列表（支持分类筛选、搜索、分页）
async function list(event) {
  try {
    const { type, category, keyword, page = 1, pageSize = 20 } = event
    console.log('试剂列表查询参数:', { type, category, keyword, page, pageSize })
    
    const col = db.collection('reagents')
    
    // 构建查询条件
    let whereCondition = { deleted: _.neq(true) }

    // 1. 根据 type 区分试剂/耗材
    if (type === 'reagent') {
      whereCondition.category = _.neq('耗材')
    } else if (type === 'consumable') {
      whereCondition.category = '耗材'
    }
    
    // 2. 分类筛选（会覆盖类型筛选）
    if (category && category !== 'all') {
      whereCondition.category = category
      console.log('添加分类筛选:', category)
    }
    
    // 3. 关键词搜索（名称/货号/品牌）
    if (keyword) {
      const reg = db.RegExp({ regexp: keyword, options: 'i' })
      whereCondition._ = _.or([
        { name: reg },
        { catalog_no: reg },
        { brand: reg },
      ])
      console.log('添加关键词搜索:', keyword)
    }
    
    console.log('最终查询条件:', whereCondition)
    
    const query = col.where(whereCondition)
    const total = await query.count()
    const { data } = await query
      .orderBy('create_time', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get()

    console.log('查询结果数量:', data.length, '总数:', total.total)
    return { code: 0, data, total: total.total }
  } catch (e) {
    console.error('试剂列表查询失败:', e)
    return { code: -1, msg: e.message }
  }
}

// 获取试剂详情
async function detail(event) {
  try {
    const res = await db.collection('reagents').doc(event.id).get()
    return { code: 0, data: res.data }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 新增试剂（仅管理员）
async function add(openid, event) {
  try {
    const { data: users } = await db.collection('users').where({ openid }).get()
    if (!users.length || users[0].role !== 'admin') return { code: 403, msg: '无权限' }

    const {
      name, category, spec, brand, catalog_no,
      location, stock, unit, warning_stock,
      expire_date, is_hazardous, pic, note
    } = event

    if (!name || !category || stock === undefined) {
      return { code: 400, msg: '名称、分类、库存为必填项' }
    }

    const res = await db.collection('reagents').add({
      data: {
        name, category,
        spec: spec || '',
        brand: brand || '',
        catalog_no: catalog_no || '',
        location: location || '',
        stock: Number(stock),
        unit: unit || '瓶',
        warning_stock: Number(warning_stock) || 1,
        expire_date: expire_date || '',
        is_hazardous: is_hazardous || false,
        pic: pic || '',
        note: note || '',
        deleted: false,
        create_time: db.serverDate(),
        update_time: db.serverDate(),
      }
    })
    return { code: 0, id: res._id }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 更新试剂信息（仅管理员）
async function update(openid, event) {
  try {
    const { data: users } = await db.collection('users').where({ openid }).get()
    if (!users.length || users[0].role !== 'admin') return { code: 403, msg: '无权限' }

    const { id, ...updateFields } = event
    delete updateFields.action
    updateFields.update_time = db.serverDate()

    await db.collection('reagents').doc(id).update({ data: updateFields })
    return { code: 0 }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 删除试剂（软删除，仅管理员）
async function remove(openid, event) {
  try {
    const { data: users } = await db.collection('users').where({ openid }).get()
    if (!users.length || users[0].role !== 'admin') return { code: 403, msg: '无权限' }

    await db.collection('reagents').doc(event.id).update({
      data: { deleted: true, update_time: db.serverDate() }
    })
    return { code: 0 }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 获取所有分类
async function categories() {
  try {
    const { data } = await db.collection('reagents')
      .where({ deleted: _.neq(true) })
      .field({ category: true })
      .get()

    const categorySet = new Set(data.map(d => d.category).filter(Boolean))
    return { code: 0, data: Array.from(categorySet) }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

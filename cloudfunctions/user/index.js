// 云函数：user
// 负责用户登录、信息查询、管理员设置

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  console.log('云函数被调用，event:', event)
  const { action } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  
  console.log('action:', action, 'openid:', openid)

  switch (action) {
    case 'login':       return login(openid, event)
    case 'register':    return register(openid, event)
    case 'getInfo':     return getInfo(openid)
    case 'updateInfo':  return updateInfo(openid, event)
    case 'setAdmin':    return setAdmin(openid, event)
    case 'listUsers':   return listUsers(openid)
    case 'deleteUser':  return deleteUser(openid, event)
    case 'adminCreateUser': return adminCreateUser(openid, event)
    case 'bindInvite':  return bindInvite(openid, event)
    default: 
      console.log('未知操作:', action)
      return { code: -1, msg: '未知操作: ' + action }
  }
}

// 统一用户认证函数（处理注册和登录）
async function authenticate(openid, event) {
  console.log('authenticate函数被调用，openid:', openid, 'event:', event)
  try {
    const col = db.collection('users')
    const { data } = await col.where({ openid }).get()

    const { nick, avatar, real_name, phone, department } = event
    const now = db.serverDate()

    if (data.length > 0) {
      // 用户已存在，更新信息
      console.log('用户已存在，更新信息:', data[0])
      const userId = data[0]._id
      const updateData = {
        last_login: now,
      }
      
      // 仅更新提供的字段
      if (nick !== undefined) updateData.nick = nick
      if (avatar !== undefined) updateData.avatar = avatar
      if (real_name !== undefined) updateData.real_name = real_name.trim()
      if (phone !== undefined) updateData.phone = phone
      if (department !== undefined) updateData.department = department
      
      await col.doc(userId).update({ data: updateData })
      console.log('用户信息已更新')
      
      // 返回更新后的用户信息
      const updatedUser = { ...data[0], ...updateData, _id: userId }
      return { code: 1, msg: '用户已存在，信息已更新', data: updatedUser }
    }

    // 新用户注册
    const newUser = {
      openid,
      nick: nick || '实验室成员',
      avatar: avatar || '',
      real_name: real_name ? real_name.trim() : '',
      phone: phone ? String(phone).trim() : '',
      department: department || '',
      role: 'member',   // 默认普通成员
      status: 'active', // 账户状态
      join_time: now,
      last_login: now,
    }
    
    console.log('准备创建用户:', newUser)
    const res = await col.add({ data: newUser })
    console.log('用户创建成功:', res)
    return { code: 0, msg: '新用户注册成功', data: { _id: res._id, ...newUser } }
  } catch (e) {
    console.error('认证失败:', e)
    return { code: -1, msg: e.message }
  }
}

// 注册新用户（保持兼容性）
async function register(openid, event) {
  const { real_name } = event
  if (!real_name || !real_name.trim()) {
    console.log('真实姓名为空')
    return { code: 400, msg: '真实姓名不能为空' }
  }
  return authenticate(openid, event)
}

async function login(openid, event) {
  const col = db.collection('users')
  const { data: userList } = await col.where({ openid }).get()

  // 1. 如果用户已存在，直接登录
  if (userList.length > 0) {
    const user = userList[0]
    // 更新最后登录时间
    await col.doc(user._id).update({ data: { last_login: db.serverDate() } })
    return { code: 0, msg: '登录成功', data: user }
  }

  // 2. 用户不存在，开始处理注册逻辑
  const { inviteOrRegCode, userInfo } = event
  if (!inviteOrRegCode) {
    return { code: 400, msg: '请输入邀请码或注册密码' }
  }

  // 3. 尝试作为邀请码，绑定预创建的账号
  const { data: pendingUsers } = await col.where({
    invite_code: inviteOrRegCode,
    status: 'pending',
  }).get()

  if (pendingUsers.length > 0) {
    const pendingUser = pendingUsers[0]
    await col.doc(pendingUser._id).update({
      data: {
        openid: openid,
        status: 'active',
        avatar: userInfo.avatarUrl || '',
        nick: userInfo.nickName || '微信用户',
        last_login: db.serverDate(),
      }
    })
    const { data: boundUser } = await col.doc(pendingUser._id).get()
    return { code: 0, msg: '绑定成功', data: boundUser }
  }

  // 4. 尝试作为通用注册密码，创建新账号
  const configCol = db.collection('config')
  const { data: config } = await configCol.doc('REGISTRATION_SETTINGS').get()
  const regPassword = config ? config.password : null

  if (regPassword && regPassword === inviteOrRegCode) {
    const now = db.serverDate()
    const newUser = {
      openid,
      nick: userInfo.nickName || '微信用户',
      avatar: userInfo.avatarUrl || '',
      real_name: '', // 自助注册时，真实姓名等信息留空，让用户后续在个人资料页补充
      phone: '',
      department: '',
      role: 'member',   // 默认普通成员
      status: 'active',
      join_time: now,
      last_login: now,
    }
    const res = await col.add({ data: newUser })
    return { code: 0, msg: '注册成功', data: { _id: res._id, ...newUser } }
  }

  // 5. 如果以上都不匹配
  return { code: 401, msg: '邀请码或注册密码无效' }
}

// 获取当前用户信息
async function getInfo(openid) {
  try {
    const { data } = await db.collection('users').where({ openid }).get()
    if (data.length === 0) return { code: 1, msg: '用户不存在' }
    return { code: 0, data: data[0] }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 更新个人信息（昵称/真实姓名/头像/手机号/部门）
async function updateInfo(openid, event) {
  try {
    const { nick, real_name, avatar, phone, department } = event
    const updateData = {}
    if (nick !== undefined) updateData.nick = nick
    if (real_name !== undefined) updateData.real_name = real_name
    if (avatar !== undefined) updateData.avatar = avatar
    if (phone !== undefined) updateData.phone = phone
    if (department !== undefined) updateData.department = department

    await db.collection('users').where({ openid }).update({ data: updateData })
    return { code: 0 }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 设置管理员（仅管理员可操作）
async function setAdmin(openid, event) {
  try {
    // 检查当前操作者是否管理员
    const { data: self } = await db.collection('users').where({ openid }).get()
    if (!self.length || self[0].role !== 'admin') {
      return { code: 403, msg: '无权限' }
    }

    const { targetId, role } = event
    await db.collection('users').doc(targetId).update({
      data: { role: role || 'member' }
    })
    return { code: 0 }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 获取用户列表（仅管理员）
async function listUsers(openid) {
  try {
    const { data: self } = await db.collection('users').where({ openid }).get()
    if (!self.length || self[0].role !== 'admin') {
      return { code: 403, msg: '无权限' }
    }
    const { data } = await db.collection('users').orderBy('join_time', 'desc').get()
    return { code: 0, data }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 删除成员（仅管理员，且不能删除自己）
async function deleteUser(openid, event) {
  try {
    const col = db.collection('users')
    const { targetId } = event || {}
    if (!targetId) return { code: 400, msg: '缺少用户ID' }

    // 当前操作者信息
    const { data: selfList } = await col.where({ openid }).get()
    if (!selfList.length || selfList[0].role !== 'admin') {
      return { code: 403, msg: '无权限' }
    }

    // 不能删除自己
    if (selfList[0]._id === targetId) {
      return { code: 400, msg: '不能删除自己' }
    }

    // 检查被删用户是否管理员，避免误删唯一管理员
    const { data: targetList } = await col.where({ _id: targetId }).get()
    if (!targetList.length) {
      return { code: 404, msg: '用户不存在' }
    }
    const target = targetList[0]
    if (target.role === 'admin') {
      const { data: admins } = await col.where({ role: 'admin' }).get()
      if (admins.length <= 1) {
        return { code: 400, msg: '至少需要保留一个管理员' }
      }
    }

    await col.doc(targetId).remove()
    return { code: 0 }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

// 管理员手动新增成员（创建“待绑定成员”）
// 规则：
// - 仅管理员
// - 生成 invite_code，并生成小程序码（scene=invite_code）
// - openid 置空，status=pending
async function adminCreateUser(openid, event) {
  try {
    const col = db.collection('users')
    const { real_name, phone, department, role } = event || {}
    if (!real_name || !String(real_name).trim()) return { code: 400, msg: '真实姓名不能为空' }

    const { data: self } = await col.where({ openid }).get()
    if (!self.length || self[0].role !== 'admin') {
      return { code: 403, msg: '无权限' }
    }

    const phoneStr = String(phone || '').trim()
    const invite_code = await generateUniqueInviteCode(col)
    const now = db.serverDate()
    const newUser = {
      openid: '', // openid 留空，等待用户绑定
      nick: String(real_name).trim(),
      avatar: '',
      real_name: String(real_name).trim(),
      phone: phoneStr,
      department: String(department || '').trim(),
      role: role === 'admin' ? 'admin' : 'member',
      status: 'pending', // 状态为“待绑定”
      invite_code, // 存入生成的唯一邀请码
      join_time: now,
      last_login: now,
    }
    const res = await col.add({ data: newUser })

    // 只返回新用户的 ID 和邀请码
    return { code: 0, data: { _id: res._id, invite_code } }
  } catch (e) {
    console.error('adminCreateUser 失败:', e)
    return { code: -1, msg: e.message }
  }
}

async function generateUniqueInviteCode(col) {
  let invite_code = ''
  let isUnique = false
  while (!isUnique) {
    // 生成更易于辨识的邀请码，例如 XXXX-XXXX
    const part1 = Math.random().toString(36).substring(2, 6).toUpperCase()
    const part2 = Math.random().toString(36).substring(2, 6).toUpperCase()
    invite_code = `${part1}-${part2}`
    const { data } = await col.where({ invite_code }).get()
    if (data.length === 0) {
      isUnique = true
    }
  }
  return invite_code
}

// 扫码绑定（scene=invite_code）
async function bindInvite(openid, event) {
  try {
    const col = db.collection('users')
    const { invite_code } = event || {}
    const code = String(invite_code || '').trim()
    if (!code) return { code: 400, msg: '缺少邀请码' }

    // 如果已经有账号，直接返回（避免重复绑定）
    const { data: existing } = await col.where({ openid }).get()
    if (existing.length > 0) {
      return { code: 1, msg: '已绑定', data: existing[0] }
    }

    const { data: pendingList } = await col.where({
      invite_code: code,
      openid: _.in(['', null]),
    }).get()
    if (!pendingList.length) return { code: 404, msg: '邀请码无效或已被绑定' }

    const pending = pendingList[0]
    const now = db.serverDate()
    const updateData = {
      openid,
      status: 'active',
      last_login: now,
    }
    await col.doc(pending._id).update({ data: updateData })
    return { code: 0, data: { ...pending, ...updateData, _id: pending._id } }
  } catch (e) {
    return { code: -1, msg: e.message }
  }
}

const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// 成员管理云函数
exports.main = async (event, context) => {
  const { action, familyId, memberId, userId, permissions, identity, inviteCode } = event
  
  try {
    const db = cloud.database()
    const _ = db.command
    
    switch (action) {
      case 'get_members': // 获取成员列表
        return await getMembers(familyId)
        
      case 'update_permissions': // 更新成员权限
        return await updatePermissions(familyId, memberId, permissions)
        
      case 'update_identity': // 更新成员身份
        return await updateIdentity(familyId, memberId, identity)
        
      case 'remove_member': // 移除成员
        return await removeMember(familyId, memberId)
        
      case 'generate_invite': // 生成邀请链接
        return await generateInvite(familyId)
        
      case 'join_by_invite': // 通过邀请加入
        return await joinByInvite(familyId, inviteCode, userId, identity)
        
      case 'get_invite_info': // 获取邀请信息
        return await getInviteInfo(inviteCode)
        
      default:
        return {
          success: false,
          message: '未知的操作类型'
        }
    }
    
  } catch (error) {
    console.error('成员管理操作异常:', error)
    return {
      success: false,
      message: '成员管理操作异常',
      error: error.message
    }
  }
}

// 获取成员列表
async function getMembers(familyId) {
  const db = cloud.database()
  
  // 检查权限
  const hasPermission = await checkPermission(familyId, 'member_manage')
  if (!hasPermission) {
    return {
      success: false,
      message: '没有成员管理权限'
    }
  }
  
  // 获取家庭成员
  const membersRes = await db.collection('family_members').where({
    familyId: familyId,
    status: 'active'
  }).get()
  
  if (membersRes.data.length === 0) {
    return {
      success: true,
      data: []
    }
  }
  
  // 获取用户信息
  const userIds = membersRes.data.map(member => member.userId)
  const usersRes = await db.collection('users').where({
    _id: _.in(userIds)
  }).get()
  
  const userMap = {}
  usersRes.data.forEach(user => {
    userMap[user._id] = user
  })
  
  // 构建成员列表
  const members = membersRes.data.map(member => ({
    memberId: member._id,
    userId: member.userId,
    userInfo: userMap[member.userId] || {},
    role: member.role,
    identity: member.identity,
    permissions: member.permissions || [],
    joinTime: member.joinTime,
    isCurrentUser: member.userId === cloud.getWXContext().OPENID
  }))
  
  return {
    success: true,
    data: members
  }
}

// 更新成员权限
async function updatePermissions(familyId, memberId, permissions) {
  const db = cloud.database()
  
  // 检查权限
  const hasPermission = await checkPermission(familyId, 'member_manage')
  if (!hasPermission) {
    return {
      success: false,
      message: '没有成员管理权限'
    }
  }
  
  // 检查目标成员是否存在
  const memberRes = await db.collection('family_members').doc(memberId).get()
  if (!memberRes.data) {
    return {
      success: false,
      message: '成员不存在'
    }
  }
  
  // 不能修改超级管理员的权限
  if (memberRes.data.role === 'super_admin') {
    return {
      success: false,
      message: '不能修改超级管理员的权限'
    }
  }
  
  // 更新权限
  await db.collection('family_members').doc(memberId).update({
    data: {
      permissions: permissions,
      updateTime: db.serverDate()
    }
  })
  
  return {
    success: true,
    message: '权限更新成功'
  }
}

// 更新成员身份
async function updateIdentity(familyId, memberId, identity) {
  const db = cloud.database()
  
  // 检查权限
  const hasPermission = await checkPermission(familyId, 'member_manage')
  if (!hasPermission) {
    return {
      success: false,
      message: '没有成员管理权限'
    }
  }
  
  // 检查目标成员是否存在
  const memberRes = await db.collection('family_members').doc(memberId).get()
  if (!memberRes.data) {
    return {
      success: false,
      message: '成员不存在'
    }
  }
  
  // 更新身份
  await db.collection('family_members').doc(memberId).update({
    data: {
      identity: identity,
      updateTime: db.serverDate()
    }
  })
  
  return {
    success: true,
    message: '身份更新成功'
  }
}

// 移除成员
async function removeMember(familyId, memberId) {
  const db = cloud.database()
  
  // 检查权限
  const hasPermission = await checkPermission(familyId, 'member_manage')
  if (!hasPermission) {
    return {
      success: false,
      message: '没有成员管理权限'
    }
  }
  
  // 检查目标成员是否存在
  const memberRes = await db.collection('family_members').doc(memberId).get()
  if (!memberRes.data) {
    return {
      success: false,
      message: '成员不存在'
    }
  }
  
  // 不能移除超级管理员
  if (memberRes.data.role === 'super_admin') {
    return {
      success: false,
      message: '不能移除超级管理员'
    }
  }
  
  // 移除成员（软删除）
  await db.collection('family_members').doc(memberId).update({
    data: {
      status: 'inactive',
      updateTime: db.serverDate()
    }
  })
  
  return {
    success: true,
    message: '成员移除成功'
  }
}

// 生成邀请链接
async function generateInvite(familyId) {
  const db = cloud.database()
  
  // 检查权限
  const hasPermission = await checkPermission(familyId, 'member_manage')
  if (!hasPermission) {
    return {
      success: false,
      message: '没有成员管理权限'
    }
  }
  
  // 生成邀请码（简单的随机字符串）
  const inviteCode = generateRandomCode(8)
  
  // 获取家庭信息
  const familyRes = await db.collection('families').doc(familyId).get()
  if (!familyRes.data) {
    return {
      success: false,
      message: '家庭不存在'
    }
  }
  
  // 保存邀请信息到配置表
  await db.collection('config').add({
    data: {
      key: `invite_${inviteCode}`,
      value: JSON.stringify({
        familyId: familyId,
        familyName: familyRes.data.name,
        creatorId: familyRes.data.creatorId,
        createTime: new Date().toISOString(),
        expireTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7天后过期
      }),
      description: `家庭邀请码: ${inviteCode}`,
      createTime: db.serverDate(),
      updateTime: db.serverDate()
    }
  })
  
  // 构建小程序路径
  const pagePath = `pages/family-setup/family-setup?inviteCode=${inviteCode}`
  
  return {
    success: true,
    data: {
      inviteCode: inviteCode,
      inviteUrl: pagePath,
      qrCodeUrl: await generateQRCode(pagePath),
      expireTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    }
  }
}

// 通过邀请加入
async function joinByInvite(familyId, inviteCode, userId, identity) {
  const db = cloud.database()
  
  // 验证邀请码
  const inviteInfo = await getInviteInfo(inviteCode)
  if (!inviteInfo.success) {
    return inviteInfo
  }
  
  // 检查用户是否已经是该家庭的成员
  const existingMember = await db.collection('family_members').where({
    familyId: familyId,
    userId: userId,
    status: 'active'
  }).get()
  
  if (existingMember.data.length > 0) {
    return {
      success: false,
      message: '您已经是该家庭的成员'
    }
  }
  
  // 获取身份配置
  const identityConfigRes = await db.collection('identity_config').where({
    name: identity,
    status: 'active'
  }).get()
  
  if (identityConfigRes.data.length === 0) {
    return {
      success: false,
      message: '无效的身份标识'
    }
  }
  
  // 添加成员
  await db.collection('family_members').add({
    data: {
      familyId: familyId,
      userId: userId,
      role: 'member', // 新成员默认为普通成员
      identity: identity,
      permissions: ['order'], // 默认有点餐权限
      joinTime: db.serverDate(),
      status: 'active'
    }
  })
  
  return {
    success: true,
    message: '加入家庭成功'
  }
}

// 获取邀请信息
async function getInviteInfo(inviteCode) {
  const db = cloud.database()
  
  // 获取邀请配置
  const configRes = await db.collection('config').where({
    key: `invite_${inviteCode}`
  }).get()
  
  if (configRes.data.length === 0) {
    return {
      success: false,
      message: '邀请码无效或已过期'
    }
  }
  
  const inviteInfo = JSON.parse(configRes.data[0].value)
  
  // 检查是否过期
  if (new Date(inviteInfo.expireTime) < new Date()) {
    return {
      success: false,
      message: '邀请码已过期'
    }
  }
  
  // 获取家庭信息
  const familyRes = await db.collection('families').doc(inviteInfo.familyId).get()
  if (!familyRes.data) {
    return {
      success: false,
      message: '家庭不存在'
    }
  }
  
  return {
    success: true,
    data: {
      familyInfo: familyRes.data,
      inviteInfo: inviteInfo
    }
  }
}

// 检查权限
async function checkPermission(familyId, permission) {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()
  
  // 获取当前用户在该家庭的成员信息
  const memberRes = await db.collection('family_members').where({
    familyId: familyId,
    userId: wxContext.OPENID,
    status: 'active'
  }).get()
  
  if (memberRes.data.length === 0) {
    return false
  }
  
  const member = memberRes.data[0]
  
  // 超级管理员拥有所有权限
  if (member.role === 'super_admin') {
    return true
  }
  
  // 检查权限列表
  const permissions = member.permissions || []
  return permissions.includes(permission)
}

// 生成随机码
function generateRandomCode(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

// 生成二维码（模拟实现）
async function generateQRCode(path) {
  // 在实际环境中，这里应该调用微信的二维码生成API
  // 这里返回一个模拟的URL
  return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(path)}`
}
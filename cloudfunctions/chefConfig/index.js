const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// 主厨配置管理云函数
exports.main = async (event, context) => {
  const { action, familyId, mealType, chefMemberId, configData } = event
  
  try {
    const db = cloud.database()
    const _ = db.command
    
    switch (action) {
      case 'get_chef_config': // 获取主厨配置
        return await getChefConfig(familyId)
        
      case 'set_chef_config': // 设置主厨配置
        return await setChefConfig(familyId, mealType, chefMemberId)
        
      case 'update_chef_config': // 更新主厨配置
        return await updateChefConfig(familyId, configData)
        
      case 'get_available_chefs': // 获取可用主厨列表
        return await getAvailableChefs(familyId)
        
      default:
        return {
          success: false,
          message: '未知的操作类型'
        }
    }
    
  } catch (error) {
    console.error('主厨配置操作异常:', error)
    return {
      success: false,
      message: '主厨配置操作异常',
      error: error.message
    }
  }
}

// 获取主厨配置
async function getChefConfig(familyId) {
  const db = cloud.database()

  // 获取当前配置
  const configRes = await db.collection('chef_config').where({
    familyId: familyId
  }).get()

  // 获取家庭成员信息
  const membersRes = await db.collection('family_members').where({
    familyId: familyId,
    status: 'active'
  }).get()

  // 构建成员映射
  const memberMap = {}
  membersRes.data.forEach(member => {
    let identity = '家庭成员'
    if (member.identity) {
      if (typeof member.identity === 'string') {
        identity = member.identity
      } else if (member.identity.name) {
        identity = member.identity.name
      }
    }

    memberMap[member._id] = {
      memberId: member._id,
      identity: identity,
      nickName: member.nickname || '未知用户',
      avatarUrl: member.avatarUrl || ''
    }
  })

  // 构建配置结果
  const mealTypes = ['breakfast', 'lunch', 'dinner']
  const mealTypeNames = {
    breakfast: '早餐',
    lunch: '午餐',
    dinner: '晚餐'
  }

  const result = {}
  mealTypes.forEach(mealType => {
    const config = configRes.data.find(c => c.mealType === mealType)

    if (config && memberMap[config.chefMemberId]) {
      const memberInfo = memberMap[config.chefMemberId]

      result[mealType] = {
        mealType: mealType,
        mealTypeName: mealTypeNames[mealType],
        chefMemberId: config.chefMemberId,
        chefInfo: {
          memberId: memberInfo.memberId,
          identity: memberInfo.identity,
          nickName: memberInfo.nickName,
          avatarUrl: memberInfo.avatarUrl
        },
        configTime: config.createTime
      }
    } else {
      result[mealType] = {
        mealType: mealType,
        mealTypeName: mealTypeNames[mealType],
        chefMemberId: null,
        chefInfo: null,
        configTime: null
      }
    }
  })

  return {
    success: true,
    data: result
  }
}

// 设置主厨配置
async function setChefConfig(familyId, mealType, chefMemberId) {
  const db = cloud.database()

  console.log('setChefConfig - familyId:', familyId, 'mealType:', mealType, 'chefMemberId:', chefMemberId)

  // 检查权限 - 支持 'menu' 和 'menu_manage' 两种权限
  const hasMenuPermission = await checkPermission(familyId, 'menu')
  const hasMenuManagePermission = await checkPermission(familyId, 'menu_manage')

  if (!hasMenuPermission && !hasMenuManagePermission) {
    console.log('setChefConfig - 权限检查失败: menu=', hasMenuPermission, 'menu_manage=', hasMenuManagePermission)
    return {
      success: false,
      message: '没有菜单管理权限'
    }
  }

  console.log('setChefConfig - 权限检查通过')
  
  // 检查是否已存在配置
  const existingConfig = await db.collection('chef_config').where({
    familyId: familyId,
    mealType: mealType
  }).get()
  
  if (existingConfig.data.length > 0) {
    // 更新现有配置
    await db.collection('chef_config').doc(existingConfig.data[0]._id).update({
      data: {
        chefMemberId: chefMemberId,
        updateTime: db.serverDate()
      }
    })
  } else {
    // 创建新配置
    await db.collection('chef_config').add({
      data: {
        familyId: familyId,
        mealType: mealType,
        chefMemberId: chefMemberId,
        createTime: db.serverDate(),
        updateTime: db.serverDate()
      }
    })
  }
  
  return {
    success: true,
    message: '主厨配置设置成功'
  }
}

// 更新主厨配置
async function updateChefConfig(familyId, configData) {
  const db = cloud.database()

  console.log('updateChefConfig - familyId:', familyId, 'configData:', JSON.stringify(configData))
  console.log('updateChefConfig - configData 键:', Object.keys(configData))
  console.log('updateChefConfig - configData 值详情:')
  for (const [key, value] of Object.entries(configData)) {
    console.log(`  ${key}: ${value} (type: ${typeof value}, isNull: ${value === null}, isUndefined: ${value === undefined})`)
  }

  // 检查权限 - 支持 'menu' 和 'menu_manage' 两种权限
  const hasMenuPermission = await checkPermission(familyId, 'menu')
  const hasMenuManagePermission = await checkPermission(familyId, 'menu_manage')

  if (!hasMenuPermission && !hasMenuManagePermission) {
    console.log('updateChefConfig - 权限检查失败: menu=', hasMenuPermission, 'menu_manage=', hasMenuManagePermission)
    return {
      success: false,
      message: '没有菜单管理权限'
    }
  }

  console.log('updateChefConfig - 权限检查通过')

  // 查询当前数据库中已有的所有配置
  const currentConfigs = await db.collection('chef_config').where({
    familyId: familyId
  }).get()
  console.log('updateChefConfig - 数据库当前配置:', JSON.stringify(currentConfigs.data))

  // 只更新指定的餐次配置，不删除其他配置
  const updatePromises = []
  for (const [mealType, chefMemberId] of Object.entries(configData)) {
    console.log(`updateChefConfig - 处理餐次 ${mealType}, chefMemberId: ${chefMemberId}`)

    // 检查是否已存在该餐次的配置
    const existingConfig = await db.collection('chef_config').where({
      familyId: familyId,
      mealType: mealType
    }).get()

    console.log(`updateChefConfig - 餐次 ${mealType} 现有配置数量: ${existingConfig.data.length}`)

    if (existingConfig.data.length > 0) {
      // 更新现有配置
      if (chefMemberId) {
        // 有新的主厨，更新配置
        console.log(`updateChefConfig - 更新餐次 ${mealType} 的主厨为 ${chefMemberId}`)
        updatePromises.push(
          db.collection('chef_config').doc(existingConfig.data[0]._id).update({
            data: {
              chefMemberId: chefMemberId,
              updateTime: db.serverDate()
            }
          })
        )
      } else {
        // 主厨为空，删除该配置
        console.log(`updateChefConfig - 删除餐次 ${mealType} 的配置`)
        updatePromises.push(
          db.collection('chef_config').doc(existingConfig.data[0]._id).remove()
        )
      }
    } else {
      // 创建新配置
      if (chefMemberId) {
        console.log(`updateChefConfig - 创建餐次 ${mealType} 的新配置，主厨为 ${chefMemberId}`)
        updatePromises.push(
          db.collection('chef_config').add({
            data: {
              familyId: familyId,
              mealType: mealType,
              chefMemberId: chefMemberId,
              createTime: db.serverDate(),
              updateTime: db.serverDate()
            }
          })
        )
      } else {
        console.log(`updateChefConfig - 餐次 ${mealType} 的 chefMemberId 为空，跳过创建`)
      }
    }
  }

  console.log('updateChefConfig - 等待所有更新操作完成')
  await Promise.all(updatePromises)
  console.log('updateChefConfig - 所有更新操作已完成')

  // 查询更新后的配置
  const updatedConfigs = await db.collection('chef_config').where({
    familyId: familyId
  }).get()
  console.log('updateChefConfig - 更新后的配置:', JSON.stringify(updatedConfigs.data))

  return {
    success: true,
    message: '主厨配置更新成功'
  }
}

// 获取可用主厨列表
async function getAvailableChefs(familyId) {
  const db = cloud.database()

  console.log('getAvailableChefs - familyId:', familyId)

  // 获取所有活跃成员
  const membersRes = await db.collection('family_members').where({
    familyId: familyId,
    status: 'active'
  }).get()

  console.log('getAvailableChefs - 查询到成员数量:', membersRes.data.length)
  console.log('getAvailableChefs - 成员数据:', JSON.stringify(membersRes.data))

  if (membersRes.data.length === 0) {
    console.log('getAvailableChefs - 没有找到活跃成员')
    return {
      success: true,
      data: []
    }
  }

  // 直接使用 family_members 表中的 nickname 和 identity 字段
  const availableChefs = membersRes.data.map(member => {
    // 处理 identity 字段，可能是字符串或对象
    let identity = '家庭成员'
    if (member.identity) {
      if (typeof member.identity === 'string') {
        identity = member.identity
      } else if (member.identity.name) {
        identity = member.identity.name
      }
    }

    console.log(`getAvailableChefs - 成员 ${member._id}: nickname=${member.nickname}, identity=${identity}`)

    return {
      memberId: member._id,
      userId: member.userId,
      identity: identity,
      nickName: member.nickname || '未知用户',
      avatarUrl: member.avatarUrl || '',
      role: member.role,
      permissions: member.permissions || []
    }
  })

  console.log('getAvailableChefs - 最终主厨列表:', JSON.stringify(availableChefs))

  return {
    success: true,
    data: availableChefs
  }
}

// 检查权限
async function checkPermission(familyId, permission) {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()

  console.log('checkPermission - OPENID:', wxContext.OPENID)
  console.log('checkPermission - familyId:', familyId)
  console.log('checkPermission - permission:', permission)

  // 直接使用 OPENID 查询用户在该家庭的成员信息
  // 因为 family_members 表中存储的是 openId，而不是 _id
  const memberRes = await db.collection('family_members').where({
    familyId: familyId,
    userId: wxContext.OPENID,
    status: 'active'
  }).get()

  console.log('checkPermission - 查询到的成员数量:', memberRes.data.length)

  if (memberRes.data.length === 0) {
    console.log('checkPermission - 成员不存在，查询条件: familyId=', familyId, 'userId=', wxContext.OPENID, 'status=active')

    // 调试：查询该用户的所有成员记录
    const allMembersRes = await db.collection('family_members').where({
      userId: wxContext.OPENID
    }).get()
    console.log('checkPermission - 该用户的所有成员记录（不限制status）:', JSON.stringify(allMembersRes.data))

    return false
  }

  const member = memberRes.data[0]
  console.log('checkPermission - 成员信息:', JSON.stringify(member))
  console.log('checkPermission - 成员角色:', member.role)

  // 超级管理员拥有所有权限
  if (member.role === 'super_admin') {
    console.log('checkPermission - 是超级管理员，拥有所有权限')
    return true
  }

  // 检查权限列表
  const permissions = member.permissions || []
  const hasPermission = permissions.includes(permission)
  console.log('checkPermission - permissions:', permissions)
  console.log('checkPermission - hasPermission:', hasPermission)

  return hasPermission
}
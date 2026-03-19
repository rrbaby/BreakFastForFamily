const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// 家庭管理云函数
exports.main = async (event, context) => {
  const { action, familyId, userId } = event

  console.log('家庭管理云函数调用:', { action, familyId, userId })

  try {
    const db = cloud.database()
    const _ = db.command

    switch (action) {
      case 'disband_family': // 解散家庭
        return await disbandFamily(familyId, userId)

      default:
        return {
          success: false,
          message: '未知的操作类型'
        }
    }

  } catch (error) {
    console.error('家庭管理操作异常:', error)
    console.error('错误堆栈:', error.stack)
    return {
      success: false,
      message: '家庭管理操作异常: ' + (error.message || '未知错误'),
      error: error.message,
      stack: error.stack
    }
  }
}

// 解散家庭
async function disbandFamily(familyId, userId) {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()

  console.log('解散家庭 - 用户openId:', wxContext.OPENID)
  console.log('解散家庭 - 传入的userId:', userId)
  console.log('解散家庭 - 家庭ID:', familyId)

  // 检查家庭是否存在
  let familyRes
  try {
    familyRes = await db.collection('families').doc(familyId).get()
  } catch (err) {
    console.error('解散家庭 - 查询家庭失败:', err)
    return {
      success: false,
      message: '查询家庭信息失败'
    }
  }

  if (!familyRes.data) {
    console.log('解散家庭 - 家庭不存在')
    return {
      success: false,
      message: '家庭不存在'
    }
  }

  console.log('解散家庭 - 家庭完整信息:', JSON.stringify(familyRes.data))
  console.log('解散家庭 - 家庭创建者字段:', {
    creatorId: familyRes.data.creatorId,
    createdBy: familyRes.data.createdBy
  })

  // 检查是否是家庭创建者（多层级检查，兼容旧数据）
  let isCreator = false
  const currentUserId = userId || wxContext.OPENID

  // 检查1：检查 creatorId 字段
  if (familyRes.data.creatorId && familyRes.data.creatorId === currentUserId) {
    isCreator = true
    console.log('解散家庭 - 通过creatorId确认权限')
  }
  // 检查2：检查 createdBy 字段（旧数据兼容）
  else if (familyRes.data.createdBy && familyRes.data.createdBy === currentUserId) {
    isCreator = true
    console.log('解散家庭 - 通过createdBy确认权限')
  }
  // 检查3：检查 family_members 表中的 role 字段
  else {
    console.log('解散家庭 - 开始检查family_members表')
    const memberRes = await db.collection('family_members').where({
      familyId: familyId,
      userId: currentUserId
    }).get()

    console.log('解散家庭 - 成员查询结果:', JSON.stringify(memberRes.data))

    if (memberRes.data.length > 0) {
      const member = memberRes.data[0]
      console.log('解散家庭 - 成员信息:', JSON.stringify(member))

      // 检查 role 字段（新数据）
      if (member.role === 'super_admin') {
        isCreator = true
        console.log('解散家庭 - 通过role字段确认权限')
      }
      // 检查 isSuperAdmin 字段（旧数据）
      else if (member.isSuperAdmin === true) {
        isCreator = true
        console.log('解散家庭 - 通过isSuperAdmin字段确认权限')
      }
    }
  }

  console.log('解散家庭 - 最终权限检查结果:', isCreator)
  console.log('解散家庭 - 当前用户:', currentUserId)

  if (!isCreator) {
    const debugInfo = {
      currentUserId: currentUserId,
      familyCreatorId: familyRes.data.creatorId,
      familyCreatedBy: familyRes.data.createdBy
    }
    console.error('解散家庭 - 权限不足，调试信息:', JSON.stringify(debugInfo))
    return {
      success: false,
      message: '只有家庭创建者可以解散家庭',
      debug: debugInfo
    }
  }

  console.log('解散家庭 - 开始删除家庭数据')

  // 1. 删除家庭成员记录
  console.log('解散家庭 - 查询家庭成员')
  const membersRes = await db.collection('family_members').where({
    familyId: familyId
  }).get()

  console.log('解散家庭 - 找到成员数量:', membersRes.data.length)
  const deleteMemberPromises = membersRes.data.map(member => {
    return db.collection('family_members').doc(member._id).remove()
  })
  await Promise.all(deleteMemberPromises)
  console.log('解散家庭 - 家庭成员删除完成')

  // 2. 删除家庭菜单
  console.log('解散家庭 - 查询家庭菜单')
  const menusRes = await db.collection('menus').where({
    familyId: familyId
  }).get()

  console.log('解散家庭 - 找到菜单数量:', menusRes.data.length)
  const deleteMenuPromises = menusRes.data.map(menu => {
    return db.collection('menus').doc(menu._id).remove()
  })
  await Promise.all(deleteMenuPromises)
  console.log('解散家庭 - 家庭菜单删除完成')

  // 3. 删除家庭订单
  console.log('解散家庭 - 查询家庭订单')
  const ordersRes = await db.collection('orders').where({
    familyId: familyId
  }).get()

  console.log('解散家庭 - 找到订单数量:', ordersRes.data.length)
  const deleteOrderPromises = ordersRes.data.map(order => {
    return db.collection('orders').doc(order._id).remove()
  })
  await Promise.all(deleteOrderPromises)
  console.log('解散家庭 - 家庭订单删除完成')

  // 4. 删除家庭配置
  console.log('解散家庭 - 查询家庭配置')
  try {
    const configsRes = await db.collection('family_configs').where({
      familyId: familyId
    }).get()

    console.log('解散家庭 - 找到配置数量:', configsRes.data.length)
    const deleteConfigPromises = configsRes.data.map(config => {
      return db.collection('family_configs').doc(config._id).remove()
    })
    await Promise.all(deleteConfigPromises)
    console.log('解散家庭 - 家庭配置删除完成')
  } catch (err) {
    console.log('解散家庭 - family_configs表可能不存在，跳过:', err.message)
  }

  // 5. 删除家庭记录
  console.log('解散家庭 - 删除家庭记录')
  try {
    await db.collection('families').doc(familyId).remove()
    console.log('解散家庭 - 家庭记录删除完成')
  } catch (err) {
    console.error('解散家庭 - 删除家庭记录失败:', err)
    throw new Error('删除家庭记录失败: ' + err.message)
  }

  console.log('解散家庭 - 所有数据删除完成')

  return {
    success: true,
    message: '家庭解散成功'
  }
}
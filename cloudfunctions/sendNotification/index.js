const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// 微信消息通知云函数
exports.main = async (event, context) => {
  const { familyId, userId, targetUserId, type, orderId, data } = event
  
  try {
    const db = cloud.database()
    
    // 1. 获取目标用户信息
    const userRes = await db.collection('users').doc(targetUserId || userId).get()
    if (!userRes.data) {
      throw new Error('用户不存在')
    }
    
    // 2. 获取订单信息
    const orderRes = await db.collection('orders').doc(orderId).get()
    const order = orderRes.data
    
    // 3. 获取家庭信息
    const familyRes = await db.collection('families').doc(familyId).get()
    const family = familyRes.data
    
    // 4. 获取家庭成员信息
    const memberRes = await db.collection('family_members').where({
      familyId: familyId,
      userId: userId
    }).get()
    
    if (memberRes.data.length === 0) {
      throw new Error('用户不是该家庭成员')
    }
    
    const member = memberRes.data[0]
    
    // 5. 硬编码的微信消息模板ID
    const templates = {
      template_user_order: {
        templateId: 'FoTar5FSqMPpXD_5x3VlfRqNo9GH3b-AAAJaH0P6Ny0' // 家人下单提醒模板
      },
      template_chef_order: {
        templateId: 'ibKHBQ8ciQcZWDlP6S4v2EDGreiWh0vAi1FzcmO4-qQ' // 主厨确认提醒模板
      }
    }
    
    // 6. 根据通知类型构建消息内容
    let templateId = ''
    let messageData = {}
    let page = `pages/order-detail/order-detail?orderId=${orderId}`
    
    switch (type) {
      case 'order_created': // 新订单通知
        // 发送给主厨的主厨订单提醒（使用模板：家人下单提醒）
        if (templates.template_user_order) {
          templateId = templates.template_user_order.templateId
          // 获取主厨用户ID
          const chefUser = await getChefUser(familyId, order.mealType)
          if (chefUser) {
            messageData = {
              name7: { value: member.nickname || member.identity || '家庭成员' }, // 联系人姓名
              thing10: { value: getOrderItemsContent(order.items) }, // 商品名称 -> 订单菜品
              time19: { value: formatTime(new Date()) }, // 时间 -> 下单时间
              time39: { value: formatDate(order.orderDate) } // 预订日期 -> 用餐日期
            }
            await sendWechatMessage(chefUser.openId, templateId, page, messageData)
          }
        }

        // 发送给用户的下单确认提醒（使用模板：主厨确认提醒）
        if (templates.template_chef_order) {
          templateId = templates.template_chef_order.templateId
          messageData = {
            thing14: { value: family.familyName || '家庭' }, // 商家名称 -> 家庭名称
            thing1: { value: getMealTypeName(order.mealType) + '订单' }, // 订单内容
            phrase2: { value: '待接单' } // 订单状态
          }
          // 发送给用户
          await sendWechatMessage(userRes.data.openId, templateId, page, messageData)
        }
        break
        
      case 'order_accepted': // 接单通知
        // 发送给用户的接单通知（使用模板：主厨确认提醒）
        if (templates.template_chef_order) {
          templateId = templates.template_chef_order.templateId
          messageData = {
            thing14: { value: family.familyName || '家庭' }, // 商家名称 -> 家庭名称
            thing1: { value: getMealTypeName(order.mealType) + '订单' }, // 订单内容
            phrase2: { value: '已确认' } // 订单状态
          }
          await sendWechatMessage(userRes.data.openId, templateId, page, messageData)
        }
        break

      case 'order_completed': // 完成通知
        // 发送给用户的完成通知（使用模板：主厨确认提醒）
        if (templates.template_chef_order) {
          templateId = templates.template_chef_order.templateId
          messageData = {
            thing14: { value: family.familyName || '家庭' }, // 商家名称 -> 家庭名称
            thing1: { value: getMealTypeName(order.mealType) + '订单' }, // 订单内容
            phrase2: { value: '已完成' } // 订单状态
          }
          await sendWechatMessage(userRes.data.openId, templateId, page, messageData)
        }
        break
        
      default:
        throw new Error('未知的通知类型')
    }
    
    // 7. 记录通知到数据库
    await db.collection('notifications').add({
      data: {
        familyId: familyId,
        userId: userId,
        targetUserId: targetUserId,
        type: type,
        title: getNotificationTitle(type),
        content: getNotificationContent(type, order, member),
        orderId: orderId,
        read: false,
        createTime: db.serverDate()
      }
    })
    
    return {
      success: true,
      message: '消息发送成功'
    }
    
  } catch (error) {
    console.error('发送通知异常:', error)
    
    // 记录失败的通知
    try {
      const db = cloud.database()
      await db.collection('notifications').add({
        data: {
          familyId: familyId,
          userId: userId,
          targetUserId: targetUserId,
          type: type,
          title: getNotificationTitle(type),
          content: getNotificationContent(type, null, null),
          orderId: orderId,
          read: false,
          sendStatus: 'failed',
          error: error.message,
          createTime: db.serverDate()
        }
      })
    } catch (logError) {
      console.error('记录通知失败:', logError)
    }
    
    return {
      success: false,
      message: '发送通知异常',
      error: error.message
    }
  }
}

// 发送微信消息
async function sendWechatMessage(openId, templateId, page, data) {
  if (!templateId) {
    throw new Error('模板ID未配置')
  }
  
  try {
    const result = await cloud.openapi.subscribeMessage.send({
      touser: openId,
      templateId: templateId,
      page: page,
      data: data,
      miniprogramState: 'formal'
    })
    
    console.log('消息发送成功:', result)
    return result
    
  } catch (error) {
    console.error('消息发送失败:', error)
    throw error
  }
}

// 获取主厨用户信息
async function getChefUser(familyId, mealType) {
  const db = cloud.database()
  
  // 获取主厨配置
  const configRes = await db.collection('config').where({
    configType: 'chef_config'
  }).get()
  
  if (configRes.data.length === 0) {
    return null
  }
  
  const chefConfig = configRes.data[0].configData
  const chefMemberId = chefConfig[`${mealType}_chef`]
  
  if (!chefMemberId) {
    return null
  }
  
  // 获取主厨成员信息
  const memberRes = await db.collection('family_members').doc(chefMemberId).get()
  if (!memberRes.data) {
    return null
  }
  
  // 获取主厨用户信息
  const userRes = await db.collection('users').doc(memberRes.data.userId).get()
  return userRes.data
}

// 获取餐次类型名称
function getMealTypeName(mealType) {
  const mealTypeMap = {
    'breakfast': '早餐',
    'lunch': '午餐',
    'dinner': '晚餐'
  }
  return mealTypeMap[mealType] || '餐次'
}

// 获取订单内容
function getOrderContent(order, member) {
  const mealType = getMealTypeName(order.mealType)
  const identity = member.identity || '家庭成员'
  const remark = order.remark ? `（${order.remark}）` : ''

  return `${identity}预订了${mealType}${remark}`
}

// 获取订单菜品内容（用于模板消息）
function getOrderItemsContent(items) {
  if (!items || !Array.isArray(items) || items.length === 0) {
    return '订单详情'
  }

  // 提取前3个菜品名称
  const itemNames = items.slice(0, 3).map(item => {
    const name = item.name || '菜品'
    const quantity = item.quantity || 1
    return `${name}x${quantity}`
  })

  let content = itemNames.join('、')
  if (items.length > 3) {
    content += `等${items.length}样菜品`
  }

  return content
}

// 格式化时间
function formatTime(date) {
  return date.toLocaleTimeString('zh-CN', { 
    hour: '2-digit', 
    minute: '2-digit' 
  })
}

// 格式化日期
function formatDate(dateStr) {
  const date = new Date(dateStr)
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
}

// 获取通知标题
function getNotificationTitle(type) {
  const titles = {
    'order_created': '新订单通知',
    'order_accepted': '订单已接单',
    'order_completed': '订单已完成'
  }
  return titles[type] || '系统通知'
}

// 获取通知内容
function getNotificationContent(type, order, member) {
  if (!order || !member) {
    return '系统通知'
  }
  
  const mealType = getMealTypeName(order.mealType)
  const identity = member.identity || '家庭成员'
  
  const contents = {
    'order_created': `${identity} 预订了${mealType}，请及时处理`,
    'order_accepted': `您预订的${mealType}已开始制作`,
    'order_completed': `您预订的${mealType}已备好，请享用`
  }
  
  return contents[type] || '系统通知'
}
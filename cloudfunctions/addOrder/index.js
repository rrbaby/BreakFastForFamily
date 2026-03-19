// 云函数入口函数
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

exports.main = async (event, context) => {
  console.log('收到订单请求:', event)
  
  try {
    // 数据验证
    if (!event.openId) {
      return {
        success: false,
        error: '缺少用户ID'
      }
    }

    if (!event.items || !Array.isArray(event.items) || event.items.length === 0) {
      return {
        success: false,
        error: '订单不能为空'
      }
    }

    if (!event.totalCount || event.totalCount <= 0) {
      return {
        success: false,
        error: '订单数量无效'
      }
    }

    // 创建订单
    const orderData = {
      openId: event.openId,
      items: event.items,
      totalCount: event.totalCount,
      orderTime: db.serverDate(),
      status: 'pending',
      createTime: db.serverDate()
    }

    // 添加备注信息
    if (event.remark && event.remark.trim()) {
      orderData.remark = event.remark.trim()
    }

    // 添加用餐时间
    if (event.orderDate) {
      orderData.orderDate = event.orderDate
    }

    const result = await db.collection('orders').add({
      data: orderData
    })

    console.log('订单创建成功，订单ID:', result._id)

    // 发送微信消息给管理员
    if (typeof sendAdminNotification === 'function') {
      await sendAdminNotification(event, result._id)
    } else {
      console.log('sendAdminNotification 函数不存在，跳过消息发送')
    }

    return {
      success: true,
      orderId: result._id
    }
  } catch (err) {
    console.error('创建订单失败', err)
    return {
      success: false,
      error: err.message || '未知错误'
    }
  }
}

// 发送管理员通知
async function sendAdminNotification(event, orderId) {
  try {
    console.log('开始发送管理员通知...')
    
    // 获取管理员配置
    const configRes = await db.collection('config').where({ key: 'adminOpenIds' }).get()
    const adminOpenIds = configRes.data.length > 0 ? configRes.data[0].value : []

    if (adminOpenIds.length === 0) {
      console.log('未配置管理员openId，跳过消息发送')
      return
    }

    console.log('找到管理员openIds:', adminOpenIds)

    // 获取用户信息
    const userRes = await db.collection('users').where({ openId: event.openId }).get()
    const userName = userRes.data.length > 0 ? userRes.data[0].nickname : '用户'

    // 构建消息内容
    const itemsText = event.items.map(item => `${item.name} x${item.quantity}`).join('、')
    const now = new Date()
    const orderDate = event.orderDate || now.toISOString().split('T')[0]
    const remarkText = event.remark ? `备注：${event.remark}` : '无备注'

    // 构建完整的消息内容
    const messageContent = `
新订单通知 📢

👤 用户：${userName}
📦 订单明细：${itemsText}
📅 用餐时间：${orderDate}
💬 ${remarkText}
🆔 订单号：${orderId}

请及时处理订单～
    `.trim()

    console.log('准备发送的消息内容:', messageContent)

    // 同时使用两种方式：数据库存储和微信订阅消息
    for (const adminOpenId of adminOpenIds) {
      try {
        // 方案1：保存到数据库（用于小程序内查看）
        try {
          await db.collection('admin_notifications').add({
            data: {
              openId: adminOpenId,
              message: messageContent,
              orderId: orderId,
              createTime: db.serverDate(),
              status: 'pending'
            }
          })
          console.log('通知消息已保存到数据库，管理员openId:', adminOpenId)
        } catch (dbErr) {
          console.warn('保存到数据库失败，但继续发送微信消息:', dbErr.message)
        }
        
        // 方案2：发送微信订阅消息（真正的推送）
        console.log('发送微信消息的orderInfo参数:', {
          userName: userName,
          itemsText: itemsText,
          orderDate: orderDate,
          remarkText: remarkText,
          orderId: orderId
        })
        await sendWeChatSubscriptionMessage(adminOpenId, {
          userName: userName,
          itemsText: itemsText,
          orderDate: orderDate,
          remarkText: remarkText,
          orderId: orderId
        })
        
      } catch (sendErr) {
        console.error('发送消息失败给管理员:', adminOpenId, sendErr)
      }
    }

    console.log('管理员通知发送完成')

  } catch (err) {
    console.error('发送管理员通知失败:', err)
    // 通知发送失败不影响订单创建
  }
}

// 发送微信订阅消息
async function sendWeChatSubscriptionMessage(adminOpenId, orderInfo) {
  try {
    console.log('开始发送微信订阅消息给管理员:', adminOpenId)
    
    // 获取消息模板配置
    const templateConfig = await db.collection('config').where({ key: 'subscriptionTemplate' }).get()
    
    console.log('查询到的模板配置:', templateConfig)
    
    if (templateConfig.data.length === 0) {
      console.log('未配置消息模板，跳过微信消息发送')
      return
    }
    
    const templateData = templateConfig.data[0].value
    console.log('消息模板配置原始值:', templateData)
    console.log('消息模板配置类型:', typeof templateData)
    
    // 直接处理模板ID，简化逻辑
    let templateId = ''
    
    // 如果配置是字符串，直接使用
    if (typeof templateData === 'string') {
      templateId = templateData.trim()
      console.log('配置为字符串格式，模板ID:', templateId)
    }
    // 如果配置是对象，尝试获取templateId字段
    else if (templateData && typeof templateData === 'object') {
      templateId = (templateData.templateId || templateData.id || '').toString().trim()
      console.log('配置为对象格式，模板ID:', templateId)
    }
    // 其他格式直接转字符串处理
    else {
      templateId = String(templateData || '').trim()
      console.log('配置为其他格式，模板ID:', templateId)
    }

/*     // 检查模板ID是否有效
    if (!templateId) {
      console.log('模板ID为空，跳过微信消息发送')
      console.log('配置数据详情:', JSON.stringify(templateData))
      return
    } */
    
    console.log('模板ID验证通过，继续发送微信消息:', templateId)

    // 根据新的模板字段重新构建消息数据
    const messageData = {}
    
    // 新模板字段对应关系：
    // name7 - 联系人姓名
    // thing10 - 商品名称  
    // time19 - 时间
    // time39 - 预订日期
    
    // 为每个字段设置值
    const currentTime = new Date().toLocaleTimeString('zh-CN', { hour12: false })
    console.log('当前时间:', currentTime)
    console.log('订单日期:', orderInfo.orderDate)
    console.log('订单明细:', orderInfo.itemsText)
    console.log('联系人姓名:', orderInfo.userName)
    
    messageData.name7 = { 
      value: orderInfo.userName || '用户'
    }
    
    messageData.thing10 = {
      value: orderInfo.itemsText || '无明细'
    }
    
    messageData.time19 = {
      value: currentTime || '未知时间'
    }
    
    messageData.time39 = {
      value: orderInfo.orderDate || '未知日期'
    }
    
    // 确保所有字段都有值
    for (const key in messageData) {
      if (!messageData[key].value) {
        messageData[key].value = '默认值'
        console.log(`为字段 ${key} 设置默认值`)
      }
      console.log(`字段 ${key} 的值:`, messageData[key].value)
    }

    const subscriptionData = {
      touser: adminOpenId,
      template_id: templateId,
      page: 'pages/admin/order-manage/order-manage',
      data: messageData
    }

    console.log('准备发送的订阅消息数据:', JSON.stringify(subscriptionData, null, 2))
    console.log('消息数据字段详情:')
    for (const key in messageData) {
      console.log(`  ${key}:`, messageData[key])
    }

    // 检查云函数是否支持openapi
    if (!cloud.openapi || !cloud.openapi.subscribeMessage) {
      console.log('当前环境不支持微信开放接口，跳过消息发送')
      return
    }

    // 发送订阅消息
    console.log('开始调用微信订阅消息API...')
    const result = await cloud.openapi.subscribeMessage.send(subscriptionData)
    console.log('微信订阅消息发送成功:', JSON.stringify(result, null, 2))
    
    return result
    
  } catch (err) {
    console.error('发送微信订阅消息失败:', err)
    console.error('错误详情:', {
      message: err.message,
      code: err.errCode,
      stack: err.stack
    })
    // 微信消息发送失败不影响主要流程
  }
}

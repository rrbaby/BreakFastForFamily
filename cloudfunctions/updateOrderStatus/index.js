// 云函数入口文件
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const { orderId, newStatus, operatorOpenId } = event

    // 数据验证
    if (!orderId) {
      return { success: false, error: '缺少订单ID' }
    }

    if (!newStatus) {
      return { success: false, error: '缺少新状态' }
    }

    // 获取订单信息
    const orderRes = await db.collection('orders').doc(orderId).get()
    if (!orderRes.data) {
      return { success: false, error: '订单不存在' }
    }

    const order = orderRes.data

    // 更新订单状态
    await db.collection('orders').doc(orderId).update({
      data: {
        status: newStatus,
        updateTime: db.serverDate()
      }
    })

    // 如果需要通知点餐用户
    if (newStatus === 'preparing' || newStatus === 'completed') {
      // 获取用户的订阅信息
      const userSubscribes = await db.collection('user_subscribes').where({
        openId: order.openId,
        status: 'accept'
      }).get()

      // 获取订阅消息模板ID
      const templateConfigRes = await db.collection('config').where({ key: 'orderNotifyTemplateId' }).get()
      const templateId = templateConfigRes.data.length > 0 ? templateConfigRes.data[0].value : ''

      if (templateId && userSubscribes.data.length > 0) {
        const itemsText = order.items.map(item => `${item.name} x${item.quantity}`).join('、')
        const now = new Date()

        const sendPromises = userSubscribes.data.map(subscribe => {
          return cloud.openapi.subscribeMessage.send({
            touser: subscribe.openId,
            templateId: templateId,
            page: 'pages/order/order',
            data: {
              thing1: {
                value: itemsText
              },
              date2: {
                value: now.toLocaleString('zh-CN', { hour12: false })
              },
              date3: {
                value: now.toLocaleDateString('zh-CN')
              }
            }
          }).catch(err => {
            console.error('发送订阅消息失败', err)
          })
        })

        await Promise.all(sendPromises)
      }
    }

    return { success: true }
  } catch (err) {
    console.error('更新订单状态失败', err)
    return { success: false, error: err }
  }
}

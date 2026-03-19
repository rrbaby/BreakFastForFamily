// 云函数入口函数
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const { openId, page = 1, limit = 20 } = event

    if (!openId) {
      return {
        success: false,
        error: '缺少用户ID',
        data: []
      }
    }

    // 计算分页
    const skip = (page - 1) * limit

    const res = await db.collection('orders')
      .where({
        openId: openId
      })
      .orderBy('orderTime', 'desc')
      .skip(skip)
      .limit(limit)
      .get()

    // 获取总数
    const countRes = await db.collection('orders')
      .where({
        openId: openId
      })
      .count()

    return {
      success: true,
      data: res.data,
      total: countRes.total,
      page: page,
      pageSize: limit
    }
  } catch (err) {
    console.error('获取订单失败', err)
    return {
      success: false,
      error: err,
      data: [],
      total: 0
    }
  }
}

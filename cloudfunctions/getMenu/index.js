// 云函数入口函数
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const { familyId } = event

    const query = db.collection('menus')
    if (familyId) {
      query.where({ familyId, status: 'active' })
    }

    const res = await query
      .orderBy('sort', 'asc')
      .get()

    return {
      success: true,
      data: res.data
    }
  } catch (err) {
    console.error('获取菜单失败', err)
    return {
      success: false,
      error: err,
      data: []
    }
  }
}

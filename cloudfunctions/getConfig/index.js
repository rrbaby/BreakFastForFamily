// 云函数入口函数
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const { key } = event

    if (!key) {
      return {
        success: false,
        error: '缺少配置key'
      }
    }

    // 从 config 集合获取配置
    const res = await db.collection('config')
      .where({ key })
      .get()

    if (res.data.length > 0) {
      return {
        success: true,
        data: res.data[0].value
      }
    } else {
      return {
        success: true,
        data: null
      }
    }
  } catch (err) {
    console.error('获取配置失败', err)
    return {
      success: false,
      error: err,
      data: null
    }
  }
}

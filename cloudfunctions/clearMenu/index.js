// 云函数入口函数
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const { familyId, confirmPassword } = event

    // 验证参数
    if (!familyId) {
      return {
        success: false,
        error: '缺少 familyId 参数'
      }
    }

    // 确认密码（安全措施，防止误删除）
    if (confirmPassword !== 'DELETE_ALL_MENUS') {
      return {
        success: false,
        error: '确认密码不正确，无法执行删除操作'
      }
    }

    // 先查询要删除的记录数
    const countRes = await db.collection('menus')
      .where({ familyId })
      .count()

    if (countRes.total === 0) {
      return {
        success: true,
        message: '没有找到需要删除的菜单数据'
      }
    }

    // 分批删除（每次删除100条，避免超时）
    const batchSize = 100
    let deletedCount = 0
    let hasMore = true

    while (hasMore) {
      // 查询一批数据
      const res = await db.collection('menus')
        .where({ familyId })
        .limit(batchSize)
        .get()

      if (res.data.length === 0) {
        hasMore = false
        break
      }

      // 删除这批数据
      const ids = res.data.map(item => item._id)
      const deletePromises = ids.map(id => db.collection('menus').doc(id).remove())

      await Promise.all(deletePromises)
      deletedCount += res.data.length

      console.log(`已删除 ${deletedCount} 条数据...`)

      // 如果获取的数据少于批次大小，说明已经删除完
      if (res.data.length < batchSize) {
        hasMore = false
      }
    }

    return {
      success: true,
      message: `成功删除 ${deletedCount} 条菜单数据`,
      deletedCount
    }

  } catch (error) {
    console.error('清空菜单失败:', error)
    return {
      success: false,
      error: error.message || '清空菜单失败'
    }
  }
}

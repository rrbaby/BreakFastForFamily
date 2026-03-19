const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// 初始化数据库集合
exports.main = async (event, context) => {
  const db = cloud.database()
  const _ = db.command

  try {
    console.log('开始初始化数据库集合...')

    // 检查并创建 chef_config 集合的测试数据
    const testChefConfig = {
      familyId: 'test_family_id',
      mealType: 'breakfast',
      chefMemberId: null,
      createTime: db.serverDate(),
      updateTime: db.serverDate()
    }

    // 尝试添加一条测试数据来创建集合
    await db.collection('chef_config').add({
      data: testChefConfig
    })

    console.log('chef_config 集合初始化成功')

    // 删除测试数据
    await db.collection('chef_config').where({
      familyId: 'test_family_id'
    }).remove()

    console.log('测试数据已清理')

    return {
      success: true,
      message: '数据库集合初始化成功'
    }

  } catch (error) {
    console.error('初始化失败:', error)
    return {
      success: false,
      message: '初始化失败',
      error: error.message
    }
  }
}

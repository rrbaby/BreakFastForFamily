// utils/initDatabase.js
// 数据库初始化脚本
const db = wx.cloud.database()

/**
 * 初始化数据库集合
 * 如果集合不存在，会在第一次写入时自动创建
 */
const initDatabase = {
  // 初始化通知集合
  initNotifications: function() {
    console.log('初始化通知集合...')
    
    // 创建一个测试文档来初始化集合
    return db.collection('admin_notifications').add({
      data: {
        openId: 'system_init',
        message: '系统初始化通知',
        orderId: 'init',
        createTime: db.serverDate(),
        status: 'read'
      }
    }).then(() => {
      console.log('通知集合初始化成功')
      return true
    }).catch(err => {
      console.warn('通知集合初始化失败，将在第一次使用时自动创建:', err)
      return false
    })
  },

  // 初始化配置集合
  initConfig: function() {
    console.log('初始化配置集合...')
    
    // 检查是否存在默认配置
    return db.collection('config').where({ key: 'adminOpenIds' }).get()
      .then(res => {
        if (res.data.length === 0) {
          // 创建默认配置
          return db.collection('config').add({
            data: {
              key: 'adminOpenIds',
              value: [],
              createTime: db.serverDate()
            }
          })
        }
        return Promise.resolve()
      })
      .then(() => {
        console.log('配置集合初始化成功')
        return true
      })
      .catch(err => {
        console.warn('配置集合初始化失败:', err)
        return false
      })
  },

  // 完整初始化
  initAll: function() {
    console.log('开始数据库初始化...')
    
    return Promise.all([
      this.initNotifications(),
      this.initConfig()
    ]).then(results => {
      console.log('数据库初始化完成', results)
      return results.every(r => r)
    })
  }
}

module.exports = initDatabase
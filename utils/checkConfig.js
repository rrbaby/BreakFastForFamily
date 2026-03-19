// utils/checkConfig.js
// 检查配置的工具
const db = wx.cloud.database()

const checkConfig = {
  // 检查订阅消息模板配置
  checkSubscriptionTemplate: function() {
    return new Promise((resolve, reject) => {
      db.collection('config').where({ key: 'subscriptionTemplate' }).get()
        .then(res => {
          console.log('数据库中的订阅模板配置:', res)
          
          if (res.data.length === 0) {
            console.log('❌ 未找到订阅模板配置')
            resolve(false)
          } else {
            const config = res.data[0]
            console.log('✅ 找到订阅模板配置:', config)
            
            if (config.value && config.value.templateId) {
              console.log('✅ 模板ID:', config.value.templateId)
              resolve(true)
            } else {
              console.log('❌ 模板配置格式错误')
              resolve(false)
            }
          }
        })
        .catch(err => {
          console.error('检查配置失败:', err)
          reject(err)
        })
    })
  },

  // 检查管理员配置
  checkAdminConfig: function() {
    return new Promise((resolve, reject) => {
      db.collection('config').where({ key: 'adminOpenIds' }).get()
        .then(res => {
          console.log('数据库中的管理员配置:', res)
          
          if (res.data.length === 0) {
            console.log('❌ 未找到管理员配置')
            resolve(false)
          } else {
            const config = res.data[0]
            console.log('✅ 找到管理员配置:', config)
            
            if (config.value && Array.isArray(config.value)) {
              console.log('✅ 管理员数量:', config.value.length)
              resolve(true)
            } else {
              console.log('❌ 管理员配置格式错误')
              resolve(false)
            }
          }
        })
        .catch(err => {
          console.error('检查管理员配置失败:', err)
          reject(err)
        })
    })
  },

  // 完整检查
  checkAll: function() {
    console.log('开始检查所有配置...')
    
    return Promise.all([
      this.checkSubscriptionTemplate(),
      this.checkAdminConfig()
    ]).then(results => {
      console.log('配置检查完成:', results)
      return results.every(r => r)
    })
  }
}

module.exports = checkConfig
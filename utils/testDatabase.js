// utils/testDatabase.js
// 数据库连接测试工具
const db = wx.cloud.database()

/**
 * 数据库连接测试类
 */
class DatabaseTest {
  constructor() {
    this.db = db
  }

  /**
   * 测试数据库连接
   */
  async testConnection() {
    console.log('开始测试数据库连接...')
    
    try {
      // 尝试获取一个简单的配置
      const result = await this.db.collection('config').limit(1).get()
      console.log('数据库连接测试成功:', result)
      return { success: true, data: result }
    } catch (err) {
      console.error('数据库连接测试失败:', err)
      return { 
        success: false, 
        error: err.message,
        code: err.errCode,
        stack: err.stack
      }
    }
  }

  /**
   * 测试创建简单数据
   */
  async testCreateData() {
    console.log('开始测试数据创建...')
    
    try {
      // 首先检查是否存在config表，如果存在则使用它进行测试
      try {
        const configCheck = await this.db.collection('config').limit(1).get()
        
        // 如果config表存在，使用它进行测试
        const testData = {
          testField: '连接测试数据',
          createTime: new Date(),
          type: 'connection_test',
          isTest: true
        }
        
        const result = await this.db.collection('config').add({ data: testData })
        console.log('数据创建测试成功（使用config表）:', result)
        
        // 清理测试数据
        await this.db.collection('config').doc(result._id).remove()
        
        return { success: true, data: result }
      } catch (configErr) {
        // config表不存在或不可用，尝试使用users表
        console.log('config表不可用，尝试使用users表...')
        
        const testData = {
          openId: 'test_connection_' + Date.now(),
          nickName: '连接测试用户',
          createTime: new Date(),
          isTest: true
        }
        
        const result = await this.db.collection('users').add({ data: testData })
        console.log('数据创建测试成功（使用users表）:', result)
        
        // 清理测试数据
        await this.db.collection('users').doc(result._id).remove()
        
        return { success: true, data: result }
      }
    } catch (err) {
      console.error('数据创建测试失败:', err)
      return { 
        success: false, 
        error: err.message,
        code: err.errCode,
        stack: err.stack
      }
    }
  }

  /**
   * 完整测试
   */
  async runFullTest() {
    console.log('开始完整数据库测试...')
    
    const connectionResult = await this.testConnection()
    const createResult = await this.testCreateData()
    
    const results = {
      connection: connectionResult,
      create: createResult,
      overall: connectionResult.success && createResult.success
    }
    
    console.log('完整测试结果:', results)
    return results
  }
}

module.exports = new DatabaseTest()
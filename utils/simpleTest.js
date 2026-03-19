// utils/simpleTest.js
// 简单的数据库测试工具
const db = wx.cloud.database()

/**
 * 简单的数据库测试
 */
class SimpleTest {
  constructor() {
    this.db = db
  }

  /**
   * 测试数据库连接
   */
  async testConnection() {
    console.log('测试数据库连接...')
    
    try {
      // 尝试获取数据库信息
      const result = await this.db.collection('config').limit(1).get()
      console.log('数据库连接成功:', result)
      return { success: true, data: result }
    } catch (err) {
      console.error('数据库连接失败:', err)
      return { 
        success: false, 
        error: err.message,
        code: err.errCode
      }
    }
  }

  /**
   * 简单创建表测试
   */
  async testCreateTable() {
    console.log('测试创建表...')
    
    try {
      const testData = {
        testField: '连接测试数据',
        createTime: new Date(),
        type: 'connection_test',
        isTest: true
      }
      
      // 尝试创建config表
      const result = await this.db.collection('config').add({ data: testData })
      console.log('表创建成功:', result)
      
      return { success: true, data: result }
    } catch (err) {
      console.error('表创建失败:', err)
      return { 
        success: false, 
        error: err.message,
        code: err.errCode
      }
    }
  }

  /**
   * 完整测试
   */
  async runFullTest() {
    console.log('开始完整测试...')
    
    const connectionResult = await this.testConnection()
    const createResult = await this.testCreateTable()
    
    const results = {
      connection: connectionResult,
      create: createResult,
      overall: connectionResult.success && createResult.success
    }
    
    console.log('完整测试结果:', results)
    return results
  }
}

module.exports = new SimpleTest()
// utils/databaseInit.js
// 严格按照数据库设计文档.md规范编写的数据库初始化脚本
const db = wx.cloud.database()

/**
 * 数据库初始化类
 */
class DatabaseInit {
  constructor() {
    this.db = db
  }

  /**
   * 创建所有表结构（严格按照数据库设计文档）
   */
  async createTables() {
    console.log('开始创建数据库表结构...')
    
    // 按照数据库设计文档定义的表结构
    const tableDefinitions = [
      {
        name: 'users',
        testData: {
          openId: 'system_table_creation_' + Date.now(),
          unionId: '',
          nickName: '系统表创建用户',
          avatarUrl: '',
          phoneNumber: '',
          createTime: new Date(),
          updateTime: new Date()
        }
      },
      {
        name: 'families',
        testData: {
          name: '系统测试家庭_' + Date.now(),
          description: '系统表创建测试家庭',
          creatorId: 'system_user_' + Date.now(),
          createTime: new Date(),
          updateTime: new Date()
        }
      },
      {
        name: 'family_members',
        testData: {
          familyId: 'test_family_' + Date.now(),
          userId: 'test_user_' + Date.now(),
          role: 'super_admin',
          identity: '系统管理员',
          permissions: ['点餐权限', '菜单管理', '订单管理', '成员管理', '数据统计'],
          joinTime: new Date(),
          status: 'active'
        }
      },
      {
        name: 'identity_config',
        testData: {
          name: '父亲',
          icon: '👨',
          sort: 1,
          status: 'active',
          createTime: new Date()
        }
      },
      {
        name: 'chef_config',
        testData: {
          familyId: 'test_family_' + Date.now(),
          mealType: 'breakfast',
          chefMemberId: 'test_member_' + Date.now(),
          createTime: new Date(),
          updateTime: new Date()
        }
      },
      {
        name: 'menus',
        testData: {
          familyId: 'test_family_' + Date.now(),
          name: '测试菜品_' + Date.now(),
          price: 100,
          imageUrl: '',
          description: '测试菜品描述',
          category: '早餐',
          status: 'active',
          createTime: new Date(),
          updateTime: new Date()
        }
      },
      {
        name: 'orders',
        testData: {
          familyId: 'test_family_' + Date.now(),
          userId: 'test_user_' + Date.now(),
          mealType: 'breakfast',
          orderDate: new Date(),
          totalAmount: 100,
          remark: '测试订单',
          status: 'pending',
          createTime: new Date(),
          updateTime: new Date()
        }
      },
      {
        name: 'order_items',
        testData: {
          orderId: 'test_order_' + Date.now(),
          menuId: 'test_menu_' + Date.now(),
          quantity: 1,
          unitPrice: 100,
          totalPrice: 100,
          remark: '测试订单项'
        }
      },
      {
        name: 'notifications',
        testData: {
          familyId: 'test_family_' + Date.now(),
          userId: 'test_user_' + Date.now(),
          type: 'order_created',
          title: '测试通知',
          content: '这是一个测试通知',
          orderId: 'test_order_' + Date.now(),
          read: false,
          createTime: new Date()
        }
      },
      {
        name: 'config',
        testData: {
          key: 'system_config_' + Date.now(),
          value: 'test_value',
          description: '系统配置测试',
          createTime: new Date(),
          updateTime: new Date()
        }
      }
    ]
    
    try {
      let successCount = 0
      
      for (const table of tableDefinitions) {
        try {
          console.log(`处理表 ${table.name}...`)
          
          // 先尝试使用极简数据创建表
          const simpleData = {
            _id: 'system_creation_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            createTime: new Date(),
            type: 'system_table_creation'
          }
          
          try {
            const result = await this.db.collection(table.name).add({ 
              data: simpleData 
            })
            console.log(`表 ${table.name} 创建成功（使用极简数据）`)
            
            // 表创建成功后，尝试添加完整测试数据
            try {
              await this.db.collection(table.name).add({ 
                data: table.testData 
              })
              console.log(`表 ${table.name} 完整测试数据添加成功`)
            } catch (dataErr) {
              console.warn(`表 ${table.name} 完整测试数据添加失败，但表已创建:`, dataErr)
            }
            
            successCount++
          } catch (createErr) {
            // 如果极简数据创建失败，可能是表已存在，尝试检查表状态
            try {
              await this.db.collection(table.name).count()
              console.log(`表 ${table.name} 已存在，跳过创建`)
              successCount++
            } catch (countErr) {
              console.error(`表 ${table.name} 创建失败且检查失败:`, createErr)
            }
          }
        } catch (err) {
          console.error(`表 ${table.name} 处理过程中出现异常:`, err)
        }
      }
      
      const success = successCount > 0
      console.log('表结构创建完成，成功数:', successCount, '总数:', tableDefinitions.length)
      
      // 立即验证表是否真正创建成功
      if (success) {
        console.log('开始验证表创建结果...')
        const verification = await this.checkDatabaseStructure()
        console.log('表创建验证结果:', verification)
      }
      
      return success
    } catch (err) {
      console.error('创建表结构失败:', err)
      return false
    }
  }

  /**
   * 初始化身份配置数据
   */
  async initIdentityConfig() {
    console.log('初始化身份配置数据...')
    
    const identities = [
      { name: '父亲', icon: '👨', sort: 1, status: 'active', createTime: new Date() },
      { name: '母亲', icon: '👩', sort: 2, status: 'active', createTime: new Date() },
      { name: '儿子', icon: '👦', sort: 3, status: 'active', createTime: new Date() },
      { name: '女儿', icon: '👧', sort: 4, status: 'active', createTime: new Date() },
      { name: '爷爷', icon: '👴', sort: 5, status: 'active', createTime: new Date() },
      { name: '奶奶', icon: '👵', sort: 6, status: 'active', createTime: new Date() },
      { name: '外公', icon: '👴', sort: 7, status: 'active', createTime: new Date() },
      { name: '外婆', icon: '👵', sort: 8, status: 'active', createTime: new Date() }
    ]

    try {
      // 检查是否已存在身份配置
      const res = await this.db.collection('identity_config').get()
      if (res.data.length === 0) {
        for (const identity of identities) {
          await this.db.collection('identity_config').add({ data: identity })
        }
        console.log('身份配置数据初始化成功')
      } else {
        console.log('身份配置数据已存在')
      }
      return true
    } catch (err) {
      console.warn('身份配置数据初始化失败:', err)
      return false
    }
  }

  /**
   * 初始化系统配置数据
   */
  async initConfig() {
    console.log('初始化系统配置数据...')
    
    const configs = [
      { 
        key: 'subscriptionTemplate', 
        value: '', 
        description: '微信订阅消息模板ID',
        createTime: new Date(),
        updateTime: new Date()
      },
      { 
        key: 'notificationTypes', 
        value: JSON.stringify(['order_created', 'order_accepted', 'order_completed']), 
        description: '支持的通知类型',
        createTime: new Date(),
        updateTime: new Date()
      }
    ]

    try {
      const res = await this.db.collection('config').get()
      if (res.data.length === 0) {
        for (const config of configs) {
          await this.db.collection('config').add({ data: config })
        }
        console.log('系统配置数据初始化成功')
      } else {
        console.log('系统配置数据已存在')
      }
      return true
    } catch (err) {
      console.warn('系统配置数据初始化失败:', err)
      return false
    }
  }

  /**
   * 检查数据库结构
   */
  async checkDatabaseStructure() {
    console.log('检查数据库结构...')
    
    const collections = [
      'users', 'families', 'family_members', 'identity_config',
      'chef_config', 'menus', 'orders', 'order_items', 'notifications', 'config'
    ]

    const results = {}
    
    for (const collection of collections) {
      try {
        const res = await this.db.collection(collection).count()
        results[collection] = {
          exists: true,
          count: res.total
        }
      } catch (err) {
        results[collection] = {
          exists: false,
          error: err.message
        }
      }
    }

    console.log('数据库结构检查结果:', results)
    return results
  }

  /**
   * 完整数据库初始化
   */
  async initAll() {
    console.log('开始数据库初始化...')
    
    try {
      // 第一步：创建表结构
      console.log('第一步：创建表结构...')
      const tableCreated = await this.createTables()
      
      if (!tableCreated) {
        console.error('表结构创建失败，无法继续初始化')
        return false
      }
      
      // 第二步：初始化数据
      console.log('第二步：初始化数据...')
      
      const results = await Promise.all([
        this.initIdentityConfig().catch(err => {
          console.error('身份配置初始化失败:', err)
          return { success: false, error: err.message }
        }),
        this.initConfig().catch(err => {
          console.error('系统配置初始化失败:', err)
          return { success: false, error: err.message }
        })
      ])

      // 分析结果
      const successResults = results.filter(r => r === true).length
      const errorResults = results.filter(r => r && r.success === false).length
      
      console.log('数据库初始化完成', { 
        successResults, 
        errorResults, 
        results 
      })
      
      // 如果表结构创建成功，就认为初始化成功
      const success = tableCreated
      
      return success
    } catch (err) {
      console.error('数据库初始化失败:', err)
      console.error('详细错误信息:', err.message, err.stack)
      return false
    }
  }
}

module.exports = new DatabaseInit()
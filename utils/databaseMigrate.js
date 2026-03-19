// utils/databaseMigrate.js
// 数据库迁移工具 - 针对现有config和admin_notifications表
const db = wx.cloud.database()

/**
 * 数据库迁移类
 */
class DatabaseMigrate {
  constructor() {
    this.db = db
  }

  /**
   * 检查现有表结构
   */
  async checkExistingTables() {
    console.log('检查现有表结构...')
    
    const tables = [
      'config',
      'admin_notifications',
      'users',
      'families'
    ]
    
    const results = {}
    
    for (const table of tables) {
      try {
        const res = await this.db.collection(table).count()
        results[table] = {
          exists: true,
          count: res.total
        }
      } catch (err) {
        results[table] = {
          exists: false,
          error: err.message
        }
      }
    }
    
    console.log('现有表结构检查结果:', results)
    return results
  }

  /**
   * 迁移配置数据到新结构
   */
  async migrateConfigData() {
    console.log('开始迁移配置数据...')
    
    try {
      // 检查现有config表数据
      const oldConfigs = await this.db.collection('config').get()
      
      if (oldConfigs.data.length === 0) {
        console.log('config表为空，无需迁移')
        return true
      }
      
      console.log('发现现有配置数据:', oldConfigs.data.length, '条')
      
      // 分析现有配置结构
      const configAnalysis = {}
      for (const config of oldConfigs.data) {
        const key = config.key || config._id
        configAnalysis[key] = {
          type: typeof config.value,
          value: config.value
        }
      }
      
      console.log('配置分析结果:', configAnalysis)
      
      // 保留现有配置数据
      console.log('保留现有config表数据')
      
      return true
    } catch (err) {
      console.error('配置数据迁移失败:', err)
      return false
    }
  }

  /**
   * 迁移通知数据到新结构
   */
  async migrateNotificationData() {
    console.log('开始迁移通知数据...')
    
    try {
      // 检查现有admin_notifications表数据
      const oldNotifications = await this.db.collection('admin_notifications').get()
      
      if (oldNotifications.data.length === 0) {
        console.log('admin_notifications表为空，无需迁移')
        return true
      }
      
      console.log('发现现有通知数据:', oldNotifications.data.length, '条')
      
      // 分析通知数据结构
      const sampleNotification = oldNotifications.data[0]
      console.log('通知数据结构示例:', {
        fields: Object.keys(sampleNotification),
        sample: sampleNotification
      })
      
      // 创建默认家庭用于迁移通知数据
      const defaultFamily = {
        name: '默认家庭',
        description: '从旧系统迁移的家庭',
        creatorId: 'system_migrate',
        createTime: this.db.serverDate(),
        updateTime: this.db.serverDate()
      }
      
      let familyId
      const familyRes = await this.db.collection('families').where({ name: '默认家庭' }).get()
      if (familyRes.data.length === 0) {
        const newFamily = await this.db.collection('families').add({ data: defaultFamily })
        familyId = newFamily._id
      } else {
        familyId = familyRes.data[0]._id
      }
      
      // 迁移通知数据到新表
      let migratedCount = 0
      for (const oldNotif of oldNotifications.data) {
        try {
          // 创建新通知结构
          const newNotification = {
            familyId: familyId,
            userId: oldNotif.userId || 'unknown',
            type: this.mapNotificationType(oldNotif),
            title: oldNotif.title || '系统通知',
            content: oldNotif.content || oldNotif.message || '',
            orderId: oldNotif.orderId || '',
            read: oldNotif.read || false,
            createTime: oldNotif.createTime || this.db.serverDate()
          }
          
          await this.db.collection('notifications').add({ data: newNotification })
          migratedCount++
          
        } catch (err) {
          console.warn('迁移单个通知失败:', oldNotif._id, err)
        }
      }
      
      console.log('通知数据迁移完成:', migratedCount, '条')
      return true
    } catch (err) {
      console.error('通知数据迁移失败:', err)
      return false
    }
  }

  /**
   * 映射通知类型
   */
  mapNotificationType(oldNotif) {
    // 根据现有通知数据结构映射到新类型
    if (oldNotif.type) {
      return oldNotif.type
    }
    
    if (oldNotif.orderId) {
      return 'order_created'
    }
    
    return 'system'
  }

  /**
   * 初始化缺失的表结构
   */
  async initializeMissingTables() {
    console.log('初始化缺失的表结构...')
    
    try {
      const tablesToInitialize = [
        'family_members',
        'identity_config', 
        'chef_config',
        'menus',
        'orders',
        'order_items',
        'notifications'
      ]
      
      const results = {}
      
      for (const table of tablesToInitialize) {
        try {
          // 尝试创建一条测试数据来初始化表
          const testData = this.getTestDataForTable(table)
          if (testData) {
            await this.db.collection(table).add({ data: testData })
            console.log('初始化表:', table)
            results[table] = { success: true }
          }
        } catch (err) {
          // 表可能已存在，忽略错误
          console.log('表可能已存在:', table, err.message)
          results[table] = { success: true, exists: true }
        }
      }
      
      console.log('表结构初始化完成:', results)
      return true
    } catch (err) {
      console.error('表结构初始化失败:', err)
      return false
    }
  }

  /**
   * 为不同表生成测试数据
   */
  getTestDataForTable(tableName) {
    const baseData = {
      createTime: this.db.serverDate(),
      updateTime: this.db.serverDate()
    }
    
    switch (tableName) {
      case 'family_members':
        return {
          ...baseData,
          familyId: 'test_family',
          userId: 'test_user',
          role: 'super_admin',
          identity: '父亲',
          permissions: ['点餐权限', '菜单管理', '订单管理', '成员管理', '数据统计'],
          joinTime: this.db.serverDate(),
          status: 'active'
        }
      
      case 'identity_config':
        return {
          ...baseData,
          name: '父亲',
          icon: '👨',
          sort: 1,
          status: 'active'
        }
      
      case 'chef_config':
        return {
          ...baseData,
          familyId: 'test_family',
          mealType: 'breakfast',
          chefMemberId: 'test_member'
        }
      
      case 'menus':
        return {
          ...baseData,
          familyId: 'test_family',
          name: '测试菜品',
          price: 1000,
          description: '测试菜品描述',
          category: '早餐',
          status: 'active'
        }
      
      case 'orders':
        return {
          ...baseData,
          familyId: 'test_family',
          userId: 'test_user',
          mealType: 'breakfast',
          orderDate: new Date().toISOString().split('T')[0],
          totalAmount: 1000,
          remark: '测试订单',
          status: 'pending'
        }
      
      case 'order_items':
        return {
          orderId: 'test_order',
          menuId: 'test_menu',
          quantity: 1,
          unitPrice: 1000,
          totalPrice: 1000,
          remark: '测试订单项'
        }
      
      case 'notifications':
        return {
          ...baseData,
          familyId: 'test_family',
          userId: 'test_user',
          type: 'system',
          title: '测试通知',
          content: '这是测试通知内容',
          read: false
        }
      
      default:
        return null
    }
  }

  /**
   * 创建家庭成员关系
   */
  async createFamilyRelationships() {
    console.log('创建家庭成员关系...')
    
    try {
      // 获取现有用户和家庭
      const [usersRes, familiesRes] = await Promise.all([
        this.db.collection('users').get(),
        this.db.collection('families').get()
      ])
      
      if (usersRes.data.length === 0 || familiesRes.data.length === 0) {
        console.log('用户或家庭数据为空，跳过关系创建')
        return true
      }
      
      const userId = usersRes.data[0]._id
      const familyId = familiesRes.data[0]._id
      
      // 检查是否已存在关系
      const existingRelation = await this.db.collection('family_members')
        .where({ familyId, userId }).get()
      
      if (existingRelation.data.length === 0) {
        // 创建家庭成员关系
        const memberData = {
          familyId,
          userId,
          role: 'super_admin',
          identity: '创建者',
          permissions: ['点餐权限', '菜单管理', '订单管理', '成员管理', '数据统计'],
          joinTime: this.db.serverDate(),
          status: 'active'
        }
        
        await this.db.collection('family_members').add({ data: memberData })
        console.log('创建家庭成员关系成功')
      } else {
        console.log('家庭成员关系已存在')
      }
      
      return true
    } catch (err) {
      console.error('创建家庭成员关系失败:', err)
      return false
    }
  }

  /**
   * 执行完整迁移 - 针对当前情况优化
   */
  async migrateAll() {
    console.log('开始数据库迁移 - 针对现有config和admin_notifications表...')
    
    try {
      // 1. 首先检查现有表结构
      const existingTables = await this.checkExistingTables()
      console.log('现有表结构:', existingTables)
      
      // 2. 迁移现有数据
      const migrationResults = await Promise.all([
        this.migrateConfigData(),
        this.migrateNotificationData()
      ])
      
      // 3. 初始化缺失的表结构
      const initializationResults = await Promise.all([
        this.initializeMissingTables(),
        this.createFamilyRelationships()
      ])
      
      const success = migrationResults.every(r => r) && initializationResults.every(r => r)
      console.log('数据库迁移完成', { 
        success, 
        migrationResults, 
        initializationResults,
        existingTables
      })
      
      return success
    } catch (err) {
      console.error('数据库迁移失败:', err)
      return false
    }
  }

  /**
   * 验证迁移结果
   */
  async verifyMigration() {
    console.log('验证迁移结果...')
    
    const verification = {}
    
    try {
      const tables = [
        'users', 'families', 'family_members', 'identity_config',
        'chef_config', 'menus', 'orders', 'order_items', 'notifications', 'config'
      ]
      
      for (const table of tables) {
        try {
          const countRes = await this.db.collection(table).count()
          verification[table] = { 
            exists: true, 
            count: countRes.total 
          }
        } catch (err) {
          verification[table] = { 
            exists: false, 
            error: err.message 
          }
        }
      }
      
      console.log('迁移验证结果:', verification)
      return verification
    } catch (err) {
      console.error('验证迁移结果失败:', err)
      return { error: err.message }
    }
  }

  /**
   * 安全迁移 - 备份现有数据并迁移
   */
  async safeMigration() {
    console.log('开始安全迁移...')
    
    try {
      // 1. 备份现有config和admin_notifications数据
      const backupResult = await this.backupExistingData()
      
      // 2. 执行迁移
      const migrationResult = await this.migrateAll()
      
      // 3. 验证迁移结果
      const verificationResult = await this.verifyMigration()
      
      console.log('安全迁移完成:', {
        backupResult,
        migrationResult,
        verificationResult
      })
      
      return migrationResult
    } catch (err) {
      console.error('安全迁移失败:', err)
      return false
    }
  }

  /**
   * 备份现有数据
   */
  async backupExistingData() {
    console.log('备份现有数据...')
    
    try {
      const backup = {}
      
      // 备份config表
      try {
        const configs = await this.db.collection('config').get()
        backup.config = {
          count: configs.data.length,
          data: configs.data
        }
      } catch (err) {
        backup.config = { error: err.message }
      }
      
      // 备份admin_notifications表
      try {
        const notifications = await this.db.collection('admin_notifications').get()
        backup.admin_notifications = {
          count: notifications.data.length,
          data: notifications.data
        }
      } catch (err) {
        backup.admin_notifications = { error: err.message }
      }
      
      console.log('数据备份完成:', backup)
      
      // 将备份信息保存到本地存储（可选）
      try {
        wx.setStorageSync('database_backup_' + Date.now(), backup)
      } catch (err) {
        console.warn('无法保存备份到本地存储:', err)
      }
      
      return backup
    } catch (err) {
      console.error('备份数据失败:', err)
      return { error: err.message }
    }
  }
}

module.exports = new DatabaseMigrate()
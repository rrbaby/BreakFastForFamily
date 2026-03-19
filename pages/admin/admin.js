// pages/admin/admin.js
const app = getApp()
const db = wx.cloud.database()
const common = require('../../utils/common.js')
const initDatabase = require('../../utils/initDatabase.js')
const checkConfig = require('../../utils/checkConfig.js')

Page({
  data: {
    isAdmin: false,
    userInfo: null,
    userPermissions: [], // 用户权限数组
    permissions: { // 权限布尔值对象
      menu: false,
      order_manage: false,
      member_manage: false,
      statistics: false
    },
    stats: {
      totalOrders: 0,
      todayOrders: 0,
      totalUsers: 0
    }
  },

  onLoad: function () {
    // 先设置默认值
    this.setData({ isAdmin: false })
    this.checkAdmin()
    // 初始化数据库集合
    this.initDatabase()
  },

  // 初始化数据库
  initDatabase: function() {
    console.log('开始初始化数据库...')
    
    // 检查是否在微信云开发环境中
    if (wx.cloud) {
      initDatabase.initAll()
        .then(success => {
          if (success) {
            console.log('数据库初始化成功')
          } else {
            console.warn('数据库初始化部分失败，但可以继续使用')
          }
        })
        .catch(err => {
          console.error('数据库初始化失败:', err)
        })
    }
  },

  checkAdmin: function() {
    var self = this
    app.getUserOpenId(function(openId) {
      self.setData({
        userInfo: { openId }
      })

      var familyInfo = app.getFamilyInfo()

      var familyId = app.getCurrentFamilyId()
      if (!familyId) {
        self.setData({
          isAdmin: false,
          userPermissions: [],
          permissions: {
            menu: false,
            order_manage: false,
            member_manage: false,
            statistics: false
          }
        })
        return
      }

      // 从数据库查询用户的角色和权限
      db.collection('family_members').where({
        familyId: familyId,
        userId: openId,
        status: 'active'
      }).get().then(function(res) {
        if (res.data.length > 0) {
          var member = res.data[0]
          var role = member.role || 'member'
          var isSuperAdmin = role === 'super_admin'
          var permissions = member.permissions || []

          // 超级管理员拥有所有权限
          if (isSuperAdmin && permissions.length === 0) {
            permissions = ['menu', 'order', 'order_manage', 'member_manage', 'statistics']
          }

          // 更新本地存储的家庭信息
          if (familyInfo) {
            familyInfo.isSuperAdmin = isSuperAdmin
            familyInfo.role = role
            familyInfo.permissions = permissions
            app.setFamilyInfo(familyInfo)
          }

          self.setData({
            isAdmin: permissions.length > 0,
            userPermissions: permissions,
            permissions: {
              menu: permissions.indexOf('menu') !== -1,
              order_manage: permissions.indexOf('order_manage') !== -1,
              member_manage: permissions.indexOf('member_manage') !== -1,
              statistics: permissions.indexOf('statistics') !== -1
            }
          }, function() {
            if (permissions.length > 0) {
              self.loadStats()
            }
          })
        } else {
          self.setData({
            isAdmin: false,
            userPermissions: [],
            permissions: {
              menu: false,
              order_manage: false,
              member_manage: false,
              statistics: false
            }
          })
        }
      }).catch(function(err) {
        self.setData({
          isAdmin: false,
          userPermissions: [],
          permissions: {
            menu: false,
            order_manage: false,
            member_manage: false,
            statistics: false
          }
        })
      })
    })
  },

  loadStats: function() {
    console.log('开始加载统计信息...')
    
    // 首先检查数据库表是否存在
    const checkTableExists = async (tableName) => {
      try {
        const result = await db.collection(tableName).count()
        return { exists: true, count: result.total }
      } catch (err) {
        if (err.errCode === -502005 || err.message.includes('collection not exists')) {
          console.warn(`表 ${tableName} 不存在`)
          return { exists: false, count: 0 }
        }
        throw err
      }
    }
    
    Promise.all([
      checkTableExists('orders'),
      checkTableExists('users')
    ]).then(([ordersResult, usersResult]) => {
      console.log('表检查结果:', { ordersResult, usersResult })
      
      // 如果orders表不存在，直接返回0
      if (!ordersResult.exists) {
        console.log('orders表不存在，统计信息设置为0')
        this.setData({
          stats: {
            totalOrders: 0,
            todayOrders: 0,
            totalUsers: usersResult.exists ? usersResult.count : 0
          }
        })
        return
      }
      
      // 如果orders表存在，加载今日订单统计
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      
      db.collection('orders')
        .where({
          orderTime: db.command.gte(today)
        })
        .count()
        .then(todayRes => {
          this.setData({
            stats: {
              totalOrders: ordersResult.count,
              todayOrders: todayRes.total,
              totalUsers: usersResult.exists ? usersResult.count : 0
            }
          })
          console.log('统计信息加载成功:', this.data.stats)
        })
        .catch(err => {
          console.error('加载今日订单失败', err)
          this.setData({
            stats: {
              totalOrders: ordersResult.count,
              todayOrders: 0,
              totalUsers: usersResult.exists ? usersResult.count : 0
            }
          })
        })
    }).catch(err => {
      console.error('加载统计失败', err)
      
      // 设置默认统计信息
      this.setData({
        stats: {
          totalOrders: 0,
          todayOrders: 0,
          totalUsers: 0
        }
      })
      
      // 显示友好提示
      wx.showModal({
        title: '统计信息加载失败',
        content: '数据库表可能尚未创建，请先初始化数据库。',
        showCancel: false
      })
    })
  },

  onShow: function() {
    var isAdmin = this.data.isAdmin
    var userPermissions = this.data.userPermissions || []

    if (isAdmin === true && userPermissions.length > 0) {
      this.loadStats()
    } else if (isAdmin === false) {
      this.checkAdmin()
    } else {
      // 如果是 undefined 或权限数组为空，重新检查权限
      this.checkAdmin()
    }
  },

  goToMenuManage: function() {
    wx.navigateTo({
      url: '/pages/admin/menu-manage/menu-manage'
    })
  },

  goToOrderManage: function() {
    wx.navigateTo({
      url: '/pages/admin/order-manage/order-manage'
    })
  },

  goToMemberManage: function() {
    wx.navigateTo({
      url: '/pages/admin/member-manage/member-manage'
    })
  },

  goToStatistics: function() {
    wx.navigateTo({
      url: '/pages/admin/statistics/statistics'
    })
  },

  goToNotifications: function() {
    wx.navigateTo({
      url: '/pages/admin/notifications/notifications'
    })
  },

  goToFamilyManage: function() {
    wx.navigateTo({
      url: '/pages/admin/member-manage/member-manage'
    })
  }
})

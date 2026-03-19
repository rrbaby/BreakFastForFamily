// pages/index/index.js
const app = getApp()
const db = wx.cloud.database()
const common = require('../../utils/common.js')

Page({
  data: {
    userInfo: null,
    familyInfo: null,
    todayMeals: [], // 今日餐次
    familyMembers: [], // 家庭成员
    recentOrders: [], // 最近订单
    loading: true,
    hasMenuManagePermission: false, // 是否有菜单管理权限
    hasMemberManagePermission: false // 是否有成员管理权限
  },

  onLoad: function(options) {
    // 检查登录状态（只在页面初始化时检查一次）
    const userInfo = app.getUserInfo()
    const familyInfo = app.getFamilyInfo()

    console.log('index onLoad - userInfo:', userInfo)
    console.log('index onLoad - familyInfo:', familyInfo)

    if (!userInfo) {
      console.log('用户未登录，跳转到登录页')
      wx.reLaunch({
        url: '/pages/login/login'
      })
      return
    }

    if (!familyInfo) {
      console.log('用户未选择家庭，跳转到家庭选择页')
      wx.reLaunch({
        url: '/pages/family-select/family-select'
      })
      return
    }

    this.setData({
      userInfo: userInfo,
      familyInfo: familyInfo,
      hasMenuManagePermission: app.checkPermission('menu') || app.checkPermission('menu_manage'),
      hasMemberManagePermission: app.checkPermission('member_manage')
    })

    this.loadHomeData()
  },

  onShow: function() {
    console.log('=== index onShow ===')
    console.log('this.data.userInfo:', JSON.stringify(this.data.userInfo))
    console.log('this.data.familyInfo:', JSON.stringify(this.data.familyInfo))

    // 页面显示时重新加载数据
    if (app.getUserInfo() && app.getFamilyInfo()) {
      this.loadHomeData()
    }
  },

  // 加载首页数据
  loadHomeData: function() {
    const currentFamilyId = app.getCurrentFamilyId()
    if (!currentFamilyId) {
      wx.reLaunch({
        url: '/pages/family-select/family-select'
      })
      return
    }

    this.setData({ loading: true })

    Promise.all([
      this.loadTodayMeals(),
      this.loadFamilyMembers(),
      this.loadRecentOrders()
    ]).then(() => {
      this.setData({ loading: false })
    }).catch(err => {
      console.error('加载首页数据失败', err)
      this.setData({ loading: false })
    })
  },

  // 加载今日餐次
  loadTodayMeals: function() {
    const today = new Date()
    const todayStr = today.toISOString().split('T')[0]

    console.log('=== loadTodayMeals 开始 ===')
    console.log('loadTodayMeals - familyId:', this.data.familyInfo.familyId)

    return db.collection('chef_config').where({
      familyId: this.data.familyInfo.familyId
    }).get().then(res => {
      const configs = res.data

      console.log('loadTodayMeals - 查询到主厨配置数量:', configs.length)
      console.log('loadTodayMeals - 主厨配置数据:', JSON.stringify(configs))

      // 获取配置的成员信息
      if (configs.length > 0) {
        // 获取成员ID列表
        const memberIds = configs.map(c => c.chefMemberId).filter(id => id)

        console.log('loadTodayMeals - 提取的成员ID列表:', memberIds)

        if (memberIds.length > 0) {
          return db.collection('family_members').where({
            _id: db.command.in(memberIds)
          }).get().then(membersRes => {
            console.log('loadTodayMeals - 查询到成员数量:', membersRes.data.length)
            console.log('loadTodayMeals - 成员数据:', JSON.stringify(membersRes.data))

            // 构建成员映射
            const memberMap = {}
            membersRes.data.forEach(member => {
              memberMap[member._id] = {
                nickname: member.nickname || '未知成员',
                identity: typeof member.identity === 'string' ? member.identity : (member.identity?.name || '成员')
              }
            })

            console.log('loadTodayMeals - 成员映射:', memberMap)
            
            // 构建餐次列表
            const mealTypes = ['breakfast', 'lunch', 'dinner']
            const mealNames = {
              breakfast: '早餐',
              lunch: '午餐',
              dinner: '晚餐'
            }
            const mealTimes = {
              breakfast: '07:00-09:00',
              lunch: '11:30-13:00',
              dinner: '18:00-20:00'
            }
            
            const meals = mealTypes.map(mealType => {
              const config = configs.find(c => c.mealType === mealType)
              const memberInfo = config && memberMap[config.chefMemberId] ? memberMap[config.chefMemberId] : null

              console.log(`loadTodayMeals - ${mealType} 配置:`, config)
              console.log(`loadTodayMeals - ${mealType} 主厨ID:`, config?.chefMemberId)
              console.log(`loadTodayMeals - ${mealType} 成员信息:`, memberInfo)

              return {
                mealType: mealType,
                name: mealNames[mealType],
                time: mealTimes[mealType],
                chefName: memberInfo ? `${memberInfo.nickname}（${memberInfo.identity}）` : '未配置',
                status: 'not_started'
              }
            })

            console.log('loadTodayMeals - 最终餐次列表:', JSON.stringify(meals))

            this.setData({
              todayMeals: meals
            })
          })
        } else {
          this.setData({
            todayMeals: this.getDefaultMeals()
          })
        }
      } else {
        this.setData({
          todayMeals: this.getDefaultMeals()
        })
      }
    }).catch(err => {
      console.error('加载今日餐次失败', err)
      this.setData({
        todayMeals: this.getDefaultMeals()
      })
    })
  },

  // 获取默认餐次
  getDefaultMeals: function() {
    return [
      {
        mealType: 'breakfast',
        name: '早餐',
        time: '07:00-09:00',
        chefName: '未配置',
        status: 'not_started'
      },
      {
        mealType: 'lunch',
        name: '午餐',
        time: '11:30-13:00',
        chefName: '未配置',
        status: 'not_started'
      },
      {
        mealType: 'dinner',
        name: '晚餐',
        time: '18:00-20:00',
        chefName: '未配置',
        status: 'not_started'
      }
    ]
  },

  // 加载家庭成员
  loadFamilyMembers: function() {
    console.log('加载家庭成员 - familyId:', this.data.familyInfo.familyId)

    var self = this
    var db = wx.cloud.database()

    return db.collection('family_members').where({
      familyId: this.data.familyInfo.familyId,
      status: 'active'
    }).get().then(function(res) {
      console.log('加载家庭成员 - 原始查询结果数量:', res.data.length)

      // 去重：根据 userId 去重，避免重复显示
      var uniqueMembers = []
      var seenUserIds = []

      res.data.forEach(function(member) {
        console.log('加载家庭成员 - 成员数据:', member.nickname, member.avatar)

        if (member.userId && seenUserIds.indexOf(member.userId) === -1) {
          seenUserIds.push(member.userId)

          // 处理 identity：可能是对象也可能是字符串
          var identityValue = '成员'
          if (member.identity) {
            if (typeof member.identity === 'string') {
              identityValue = member.identity
            } else if (member.identity.name) {
              identityValue = member.identity.name
            }
          }

          // 确保每个成员都有必要的字段
          var memberWithDefaults = {
            _id: member._id,
            userId: member.userId,
            nickname: member.nickname || '微信用户',
            identity: identityValue,
            avatar: member.avatar || '',
            role: member.role || 'member',
            joinTime: member.joinTime
          }

          uniqueMembers.push(memberWithDefaults)
        }
      })

      console.log('加载家庭成员 - 去重后成员数:', uniqueMembers.length)

      self.setData({
        familyMembers: uniqueMembers.slice(0, 6) // 只显示前6个成员
      })
    }).catch(function(err) {
      console.error('加载家庭成员失败', err)
    })
  },

  // 加载最近订单
  loadRecentOrders: function() {
    return db.collection('orders').where({
      familyId: this.data.familyInfo.familyId
    }).orderBy('createdAt', 'desc').limit(5).get().then(res => {
      // 处理订单数据，将items数组格式化为可读文本
      const ordersWithItems = res.data.map(order => {
        let itemsText = ''
        if (order.items && Array.isArray(order.items)) {
          itemsText = order.items.map(item => `${item.name} x${item.quantity}`).join('、')
        }

        // 格式化时间
        let timeDisplay = ''
        if (order.createdAt) {
          const date = new Date(order.createdAt)
          const month = date.getMonth() + 1
          const day = date.getDate()
          const hour = date.getHours().toString().padStart(2, '0')
          const minute = date.getMinutes().toString().padStart(2, '0')
          timeDisplay = `${month}/${day} ${hour}:${minute}`
        }

        return {
          ...order,
          items: itemsText,
          createdAt: timeDisplay,
          statusText: common.getStatusText(order.status) // 添加状态文本转换
        }
      })

      this.setData({
        recentOrders: ordersWithItems
      })
    }).catch(err => {
      console.error('加载最近订单失败', err)
    })
  },

  // 选择餐次点餐
  selectMeal: function(e) {
    const mealType = e.currentTarget.dataset.mealType
    const meal = this.data.todayMeals.find(m => m.mealType === mealType)

    if (!meal) {
      wx.showToast({
        title: '餐次信息无效',
        icon: 'none'
      })
      return
    }

    // 移除餐次状态检查，允许随时点餐
    // 跳转到点餐页面
    wx.navigateTo({
      url: `/pages/order-create/order-create?mealType=${mealType}`
    })
  },

  // 查看菜单
  viewMenu: function() {
    wx.switchTab({
      url: '/pages/menu/menu'
    })
  },

  // 查看订单
  viewOrders: function() {
    wx.switchTab({
      url: '/pages/order/order'
    })
  },

  // 处理订单（跳转到订单管理）
  handleOrder: function(e) {
    const orderId = e.currentTarget.dataset.id
    if (app.checkPermission('order_manage')) {
      wx.navigateTo({
        url: '/pages/admin/order-manage/order-manage'
      })
    } else {
      wx.showToast({
        title: '无权限处理订单',
        icon: 'none'
      })
    }
  },

  // 查看家庭成员
  viewFamilyMembers: function() {
    if (app.checkPermission('member_manage')) {
      wx.navigateTo({
        url: '/pages/admin/member-manage/member-manage'
      })
    } else {
      wx.showToast({
        title: '无权限查看成员管理',
        icon: 'none'
      })
    }
  },

  // 查看主厨配置
  viewChefConfig: function() {
    if (app.checkPermission('menu') || app.checkPermission('menu_manage')) {
      wx.navigateTo({
        url: '/pages/chef-config/chef-config'
      })
    } else {
      wx.showToast({
        title: '无权限配置主厨',
        icon: 'none'
      })
    }
  },

  // 刷新数据
  onPullDownRefresh: function() {
    this.loadHomeData().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  // 切换家庭
  switchFamily: function() {
    wx.navigateTo({
      url: '/pages/family-select/family-select'
    })
  },

  // 分享功能
  onShareAppMessage: function() {
    return {
      title: `欢迎加入${this.data.familyInfo.familyName}家庭点餐助手`,
      path: '/pages/login/login'
    }
  }
})
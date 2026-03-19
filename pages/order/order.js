// pages/order/order.js
const app = getApp()
const db = wx.cloud.database()
const common = require('../../utils/common.js')

Page({
  data: {
    userInfo: null,
    familyInfo: null,
    orders: [], // 订单列表
    orderStatus: ['全部', '待接单', '已确认', '已完成', '已取消'], // 订单状态
    selectedStatus: '全部',
    loading: true,
    hasOrderManagePermission: false,
    currentTab: 'orders' // orders: 订单列表, create: 创建订单
  },

  onLoad: function(options) {
    // 检查登录状态
    if (!app.checkLogin()) {
      return
    }

    this.setData({
      userInfo: app.getUserInfo(),
      familyInfo: app.getFamilyInfo(),
      hasOrderManagePermission: app.checkPermission('order_manage')
    })

    // 检查是否有快速点餐参数
    if (options.quickOrder === 'true' && options.itemId) {
      this.setData({
        currentTab: 'create',
        quickOrderItemId: options.itemId
      })
    }

    this.loadOrders()
  },

  onShow: function() {
    // 页面显示时重新加载数据
    if (app.getUserInfo() && app.getFamilyInfo()) {
      this.loadOrders()
    }
  },

  // 加载订单数据
  loadOrders: function() {
    this.setData({ loading: true })

    let query = {
      familyId: this.data.familyInfo.familyId
    }

    // 按状态筛选
    if (this.data.selectedStatus !== '全部') {
      const statusMap = {
        '待接单': 'pending',
        '已确认': 'processing',
        '已完成': 'completed',
        '已取消': 'cancelled'
      }
      query.status = statusMap[this.data.selectedStatus]
    }

    console.log('加载订单 - 查询条件:', query)

    db.collection('orders').where(query)
      .orderBy('createdAt', 'desc')
      .get()
      .then(res => {
        const orders = res.data
        console.log('加载订单 - 订单列表:', orders)
        
        // 获取所有不重复的用户ID（兼容 userId 和 _openid 两种字段）
        const userIds = [...new Set(orders.map(order => order.userId || order._openid))]
        console.log('加载订单 - 用户ID列表:', userIds)

        // 查询用户信息
        if (userIds.length > 0) {
          return db.collection('family_members')
            .where({
              familyId: this.data.familyInfo.familyId,
              userId: db.command.in(userIds)
            })
            .get()
            .then(membersRes => {
              console.log('加载订单 - 查询到的成员列表:', membersRes.data)
              
              // 创建用户信息映射
              const userMap = {}
              membersRes.data.forEach(member => {
                console.log('处理成员 - userId:', member.userId, 'nickname:', member.nickname, 'identity:', member.identity)
                
                // 处理身份显示
                let roleDisplay = '成员'
                if (member.identity) {
                  if (typeof member.identity === 'string') {
                    roleDisplay = member.identity
                  } else if (member.identity.name) {
                    roleDisplay = member.identity.name
                  }
                }

                userMap[member.userId] = {
                  nickName: member.nickname || '未知用户',
                  role: roleDisplay,
                  avatar: member.avatar || ''
                }
              })
              console.log('加载订单 - 用户信息映射:', userMap)
              return { orders, userMap }
            })
        }

        return { orders, userMap: {} }
      })
      .then(({ orders, userMap }) => {
        // 处理订单数据，添加用户信息
        const ordersWithUserInfo = orders.map(order => {
          const orderUserId = order.userId || order._openid
          const userInfo = userMap[orderUserId] || {
            nickName: '未知用户',
            role: '成员'
          }
          console.log('订单处理 - userId:', order.userId, '_openid:', order._openid, '最终userId:', orderUserId, 'userInfo:', userInfo)

          return {
            ...order,
            userId: orderUserId, // 统一使用 userId 字段
            orderTime: common.formatTime(order.createdAt),
            statusText: common.getStatusText(order.status),
            totalCount: this.calculateTotalCount(order.items),
            userInfo: userInfo
          }
        })

        console.log('加载订单 - 最终订单列表:', ordersWithUserInfo)

        this.setData({
          orders: ordersWithUserInfo,
          loading: false
        })
      })
      .catch(err => {
        console.error('加载订单失败', err)
        this.setData({ loading: false })
      })
  },

  // 计算订单总份数
  calculateTotalCount: function(items) {
    if (!items || !Array.isArray(items)) return 0
    return items.reduce((total, item) => total + (item.quantity || 0), 0)
  },

  // 切换订单状态筛选
  selectStatus: function(e) {
    const status = e.currentTarget.dataset.status
    this.setData({
      selectedStatus: status
    }, () => {
      this.loadOrders()
    })
  },

  // 切换标签页
  switchTab: function(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({
      currentTab: tab
    })
  },

  // 创建新订单
  createOrder: function() {
    wx.navigateTo({
      url: '/pages/order/order?create=true'
    })
  },

  // 查看订单详情
  viewOrderDetail: function(e) {
    const orderId = e.currentTarget.dataset.id
    if (!orderId) {
      wx.showToast({
        title: '订单ID无效',
        icon: 'none'
      })
      return
    }
    wx.navigateTo({
      url: `/pages/order-detail/order-detail?id=${orderId}`
    })
  },

  // 接单操作（管理员权限）
  acceptOrder: function(e) {
    if (!this.data.hasOrderManagePermission) {
      wx.showToast({
        title: '无权限操作',
        icon: 'none'
      })
      return
    }

    const orderId = e.currentTarget.dataset.id
    
    wx.showModal({
      title: '确认接单',
      content: '确认接单？',
      success: (res) => {
        if (res.confirm) {
          this.updateOrderStatus(orderId, 'processing', '已确认')
        }
      }
    })
  },

  // 完成订单（管理员权限）
  completeOrder: function(e) {
    if (!this.data.hasOrderManagePermission) {
      wx.showToast({
        title: '无权限操作',
        icon: 'none'
      })
      return
    }

    const orderId = e.currentTarget.dataset.id
    
    wx.showModal({
      title: '确认完成',
      content: '确认订单已完成？',
      success: (res) => {
        if (res.confirm) {
          this.updateOrderStatus(orderId, 'completed', '已完成')
        }
      }
    })
  },

  // 取消订单
  cancelOrder: function(e) {
    const orderId = e.currentTarget.dataset.id
    const order = this.data.orders.find(o => o._id === orderId)

    if (!order) {
      wx.showToast({
        title: '订单不存在',
        icon: 'none'
      })
      return
    }

    // 只能取消待接单状态的订单
    if (order.status !== 'pending') {
      wx.showToast({
        title: '只能撤销待接单的订单',
        icon: 'none'
      })
      return
    }

    // 兼容 userId 和 _openid 字段
    const orderUserId = order.userId || order._openid

    // 只能取消自己的订单或管理员权限
    if (orderUserId !== this.data.userInfo.openId && !this.data.hasOrderManagePermission) {
      wx.showToast({
        title: '只能撤销自己的订单',
        icon: 'none'
      })
      return
    }

    wx.showModal({
      title: '确认撤销',
      content: '确认撤销该订单？',
      success: (res) => {
        if (res.confirm) {
          this.updateOrderStatus(orderId, 'cancelled', '已撤销')
        }
      }
    })
  },

  // 更新订单状态
  updateOrderStatus: function(orderId, status, statusText) {
    db.collection('orders').doc(orderId).update({
      data: {
        status: status,
        updatedAt: db.serverDate()
      }
    }).then(() => {
      // 重新加载订单列表以获取最新状态和状态文本
      this.loadOrders()

      wx.showToast({
        title: statusText + '成功',
        icon: 'success'
      })

      // 发送微信通知
      this.sendWechatNotification(orderId, status)
    }).catch(err => {
      console.error('更新订单状态失败', err)
      wx.showToast({
        title: '操作失败',
        icon: 'none'
      })
    })
  },

  // 发送微信通知
  sendWechatNotification: function(orderId, status) {
    console.log('发送微信通知:', orderId, status)

    // 映射状态到通知类型
    const typeMap = {
      'processing': 'order_accepted',
      'completed': 'order_completed'
    }

    const type = typeMap[status]
    if (!type) {
      console.log('无需发送通知的状态:', status)
      return
    }

    // 查找订单详情
    const order = this.data.orders.find(o => o._id === orderId)
    if (!order) {
      console.error('订单不存在:', orderId)
      return
    }

    // 调用云函数发送通知
    wx.cloud.callFunction({
      name: 'sendNotification',
      data: {
        familyId: this.data.familyInfo.familyId,
        userId: order.userId || order._openid,
        orderId: orderId,
        type: type
      }
    }).then(res => {
      console.log('通知发送成功:', res.result)
    }).catch(err => {
      console.error('通知发送失败:', err)
    })
  },

  // 刷新数据
  onPullDownRefresh: function() {
    this.loadOrders().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  // 分享功能
  onShareAppMessage: function() {
    return {
      title: `${this.data.familyInfo.familyName}的订单管理`,
      path: '/pages/order/order'
    }
  }
})
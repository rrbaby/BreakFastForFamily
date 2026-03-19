// pages/admin/order-manage/order-manage.js
const app = getApp()
const db = wx.cloud.database()
const common = require('../../../utils/common.js')

Page({
  data: {
    orders: [],
    filterStatus: 'all',
    userInfo: null,
    isAdmin: false
  },

  onLoad: function () {
    this.checkAdmin()
  },

  onShow: function() {
    if (this.data.isAdmin) {
      this.loadOrders()
    }
  },

  checkAdmin: function() {
    app.getUserOpenId(openId => {
      this.setData({ userInfo: { openId } })

      wx.cloud.callFunction({
        name: 'getConfig',
        data: { key: 'adminOpenIds' },
        success: res => {
          const adminOpenIds = res.result.data || []
          const isAdmin = common.isAdmin(openId, adminOpenIds)
          this.setData({ isAdmin }, () => {
            if (isAdmin) {
              this.loadOrders()
            }
          })
        },
        fail: () => {
          const adminOpenIds = []
          const isAdmin = common.isAdmin(openId, adminOpenIds)
          this.setData({ isAdmin })
        }
      })
    })
  },

  loadOrders: function() {
    wx.showLoading({ title: '加载中...' })

    let query = db.collection('orders')

    if (this.data.filterStatus !== 'all') {
      query = query.where({
        status: this.data.filterStatus
      })
    }

    query
      .orderBy('orderTime', 'desc')
      .limit(50)
      .get()
      .then(res => {
        const orders = res.data

        // 获取所有不重复的用户ID
        const userIds = [...new Set(orders.map(order => order.userId))]

        // 查询用户信息
        if (userIds.length > 0) {
          return db.collection('family_members')
            .where({
              userId: db.command.in(userIds)
            })
            .get()
            .then(membersRes => {
              // 创建用户信息映射
              const userMap = {}
              membersRes.data.forEach(member => {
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
                  role: roleDisplay
                }
              })

              return { orders, userMap }
            })
        }

        return { orders, userMap: {} }
      })
      .then(({ orders, userMap }) => {
        // 处理订单数据，添加用户信息
        const ordersWithUserInfo = orders.map(order => {
          const userInfo = userMap[order.userId] || {
            nickName: '未知用户',
            role: '成员'
          }
          return {
            ...order,
            orderTimeStr: common.formatTime(order.orderTime),
            statusText: common.getStatusText(order.status),
            totalCount: this.calculateTotalCount(order.items),
            userInfo: userInfo
          }
        })

        this.setData({ orders: ordersWithUserInfo })
        wx.hideLoading()
      })
      .catch(err => {
        console.error('加载订单失败', err)
        wx.hideLoading()
        wx.showToast({ title: '加载失败', icon: 'none' })
      })
  },

  // 计算订单总份数
  calculateTotalCount: function(items) {
    if (!items || !Array.isArray(items)) return 0
    return items.reduce((total, item) => total + (item.quantity || 0), 0)
  },

  // 筛选订单
  onFilterChange: function(e) {
    const filterStatus = e.currentTarget.dataset.status
    this.setData({ filterStatus }, () => {
      this.loadOrders()
    })
  },

  // 更新订单状态
  onUpdateStatus: function(e) {
    const { id, status } = e.currentTarget.dataset

    const statusMap = {
      'pending': 'preparing',
      'preparing': 'completed',
      'completed': 'pending'
    }

    const newStatus = statusMap[status] || 'pending'
    const statusTextMap = {
      'pending': '已确认',
      'preparing': '已完成',
      'completed': '重新制作'
    }

    wx.showModal({
      title: '确认更新',
      content: `确定将订单状态改为"${statusTextMap[newStatus]}"吗？`,
      success: res => {
        if (res.confirm) {
          wx.showLoading({ title: '更新中...' })

          wx.cloud.callFunction({
            name: 'updateOrderStatus',
            data: {
              orderId: id,
              newStatus: newStatus,
              operatorOpenId: this.data.userInfo.openId
            },
            success: () => {
              wx.hideLoading()
              wx.showToast({ title: '更新成功', icon: 'success' })
              this.loadOrders()
            },
            fail: err => {
              console.error('更新失败', err)
              wx.hideLoading()
              wx.showToast({ title: '更新失败', icon: 'none' })
            }
          })
        }
      }
    })
  },

  // 退回订单
  onRejectOrder: function(e) {
    const id = e.currentTarget.dataset.id

    // 获取订单信息
    const order = this.data.orders.find(o => o._id === id)
    if (!order) return

    wx.showModal({
      title: '退回订单',
      editable: true,
      placeholderText: '请输入退回原因',
      success: res => {
        if (res.confirm && res.content) {
          wx.showLoading({ title: '处理中...' })

          wx.cloud.callFunction({
            name: 'updateOrderStatus',
            data: {
              orderId: id,
              newStatus: 'rejected',
              rejectReason: res.content,
              operatorOpenId: this.data.userInfo.openId
            },
            success: () => {
              wx.hideLoading()
              wx.showToast({ title: '已退回', icon: 'success' })
              this.loadOrders()
            },
            fail: err => {
              console.error('退回失败', err)
              wx.hideLoading()
              wx.showToast({ title: '退回失败', icon: 'none' })
            }
          })
        }
      }
    })
  },

  // 查看详情
  onViewDetail: function(e) {
    const index = e.currentTarget.dataset.index
    const order = this.data.orders[index]

    const itemsText = order.items.map(item =>
      `${item.name} x${item.quantity}`
    ).join('\n')

    wx.showModal({
      title: '订单详情',
      content: `订单时间：${order.orderTimeStr}\n\n餐品：\n${itemsText}\n\n总计：${order.totalCount || order.items.reduce((sum, i) => sum + i.quantity, 0)} 份\n\n状态：${order.statusText}`,
      showCancel: false,
      confirmText: '知道了'
    })
  },

  // 下拉刷新
  onPullDownRefresh: function() {
    this.loadOrders().then(() => {
      wx.stopPullDownRefresh()
    })
  }
})

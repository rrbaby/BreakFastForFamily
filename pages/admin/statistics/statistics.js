// pages/admin/statistics/statistics.js
const app = getApp()
const db = wx.cloud.database()
const common = require('../../../utils/common.js')

Page({
  data: {
    isAdmin: false,
    filterOpenId: '', // 筛选用户 ID
    stats: {
      totalCount: 0,
      totalOrders: 0,
      avgOrderCount: 0,
      todayCount: 0,
      todayOrders: 0,
      monthCount: 0,
      monthOrders: 0
    },
    popularItems: [], // 热门餐品
    recentOrders: [], // 最近订单
    userStats: null, // 用户统计（如果是单用户查看）
    loading: false
  },

  onLoad: function(options) {
    if (options.openId) {
      this.setData({ filterOpenId: options.openId })
    }
    this.checkAdmin()
  },

  onShow: function() {
    if (this.data.isAdmin) {
      this.loadStats()
    }
  },

  onPullDownRefresh: function() {
    this.loadStats().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  checkAdmin: function() {
    app.getUserOpenId(openId => {
      wx.cloud.callFunction({
        name: 'getConfig',
        data: { key: 'adminOpenIds' },
        success: res => {
          const adminOpenIds = res.result.data || []
          const isAdmin = common.isAdmin(openId, adminOpenIds)
          this.setData({ isAdmin }, () => {
            if (isAdmin) {
              this.loadStats()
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

  loadStats: function() {
    wx.showLoading({ title: '加载中...' })

    // 构建查询条件
    let whereCondition = {}
    if (this.data.filterOpenId) {
      whereCondition = { openId: this.data.filterOpenId }
    }

    // 总订单统计
    db.collection('orders')
      .where(whereCondition)
      .orderBy('orderTime', 'desc')
      .limit(100)
      .get()
      .then(res => {
        const orders = res.data
        const totalCount = orders.reduce((sum, order) => sum + (order.totalCount || 0), 0)
        const avgOrderCount = orders.length > 0 ? totalCount / orders.length : 0

        // 今日统计
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const todayOrders = orders.filter(order => {
          const orderDate = new Date(order.orderTime)
          return orderDate >= today
        })
        const todayCount = todayOrders.reduce((sum, order) => sum + (order.totalCount || 0), 0)

        // 本月统计
        const monthStart = new Date()
        monthStart.setDate(1)
        monthStart.setHours(0, 0, 0, 0)
        const monthOrders = orders.filter(order => {
          const orderDate = new Date(order.orderTime)
          return orderDate >= monthStart
        })
        const monthCount = monthOrders.reduce((sum, order) => sum + (order.totalCount || 0), 0)

        // 统计热门餐品
        const itemCount = {}
        orders.forEach(order => {
          order.items.forEach(item => {
            if (!itemCount[item.name]) {
              itemCount[item.name] = 0
            }
            itemCount[item.name] += item.quantity
          })
        })

        const popularItems = Object.keys(itemCount)
          .map(name => ({
            name,
            count: itemCount[name]
          }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 10)

        // 如果是单用户查看，获取用户信息
        let userStats = null
        if (this.data.filterOpenId) {
          userStats = {
            orderCount: orders.length,
            totalCount: totalCount,
            avgCount: avgOrderCount
          }
        }

        this.setData({
          stats: {
            totalCount: totalCount,
            totalOrders: orders.length,
            avgOrderCount: avgOrderCount.toFixed(1),
            todayCount: todayCount,
            todayOrders: todayOrders.length,
            monthCount: monthCount,
            monthOrders: monthOrders.length
          },
          popularItems,
          recentOrders: orders.slice(0, 10).map(order => ({
            ...order,
            orderTimeStr: common.formatTime(order.orderTime)
          })),
          userStats
        })

        wx.hideLoading()
      })
      .catch(err => {
        console.error('加载统计失败', err)
        wx.hideLoading()
        common.showError('加载失败')
      })
  },

  // 切换时间范围视图
  switchView: function(e) {
    const view = e.currentTarget.dataset.view
    this.setData({ currentView: view })
  }
})

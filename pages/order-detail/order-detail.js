 // pages/order-detail/order-detail.js
const app = getApp()
const db = wx.cloud.database()

Page({
  data: {
    orderId: '',
    order: null,
    userInfo: null,
    familyInfo: null,
    hasOrderManagePermission: false,
    loading: true
  },

  onLoad: function(options) {
    // 检查登录状态
    if (!app.checkLogin()) {
      return
    }

    this.setData({
      orderId: options.id,
      userInfo: app.getUserInfo(),
      familyInfo: app.getFamilyInfo(),
      hasOrderManagePermission: app.checkPermission('order_manage')
    })

    this.loadOrderDetail()
  },

  // 加载订单详情
  loadOrderDetail: function() {
    db.collection('orders').doc(this.data.orderId).get().then(res => {
      const order = res.data
      
      // 检查订单是否属于当前家庭
      if (order.familyId !== this.data.familyInfo.familyId) {
        wx.showToast({
          title: '订单不存在',
          icon: 'none'
        })
        wx.navigateBack()
        return
      }

      this.setData({
        order: order,
        loading: false
      })
    }).catch(err => {
      console.error('加载订单详情失败', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
      this.setData({ loading: false })
    })
  },

  // 接单操作
  acceptOrder: function() {
    if (!this.data.hasOrderManagePermission) {
      wx.showToast({
        title: '无权限操作',
        icon: 'none'
      })
      return
    }

    wx.showModal({
      title: '确认接单',
      content: '确认接单？',
      success: (res) => {
        if (res.confirm) {
          this.updateOrderStatus('processing')
        }
      }
    })
  },

  // 完成订单
  completeOrder: function() {
    if (!this.data.hasOrderManagePermission) {
      wx.showToast({
        title: '无权限操作',
        icon: 'none'
      })
      return
    }

    wx.showModal({
      title: '确认完成',
      content: '确认订单已完成？',
      success: (res) => {
        if (res.confirm) {
          this.updateOrderStatus('completed')
        }
      }
    })
  },

  // 取消订单
  cancelOrder: function() {
    const order = this.data.order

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
          this.updateOrderStatus('cancelled')
        }
      }
    })
  },

  // 更新订单状态
  updateOrderStatus: function(status) {
    const statusText = {
      'processing': '已确认',
      'completed': '已完成',
      'cancelled': '已撤销'
    }[status]

    db.collection('orders').doc(this.data.orderId).update({
      data: {
        status: status,
        updatedAt: db.serverDate()
      }
    }).then(() => {
      // 更新本地数据
      this.setData({
        'order.status': status,
        'order.updatedAt': new Date()
      })

      wx.showToast({
        title: statusText + '成功',
        icon: 'success'
      })

      // 延迟返回上一页
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    }).catch(err => {
      console.error('更新订单状态失败', err)
      wx.showToast({
        title: '操作失败',
        icon: 'none'
      })
    })
  },

  // 发送状态变更通知
  sendStatusNotification: function(status) {
    // 这里实现微信模板消息发送
    console.log('发送状态通知:', status)
    
    // 实际实现需要微信模板消息权限
    // if (status === 'processing') {
    //   // 发送"开始制作"通知给下单用户
    // } else if (status === 'completed') {
    //   // 发送"制作完成"通知给下单用户
    // }
  },

  // 复制订单信息
  copyOrderInfo: function() {
    const order = this.data.order
    const orderInfo = `订单信息：
下单时间：${this.formatTime(order.createdAt)}
餐次：${this.getMealTypeText(order.mealType)}
下单人：${order.userName}
总金额：${order.totalPrice}元
状态：${this.getStatusText(order.status)}`

    wx.setClipboardData({
      data: orderInfo,
      success: () => {
        wx.showToast({
          title: '订单信息已复制',
          icon: 'success'
        })
      }
    })
  },

  // 格式化时间
  formatTime: function(timestamp) {
    if (!timestamp) return ''
    const date = new Date(timestamp)
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()} ${date.getHours()}:${date.getMinutes()}`
  },

  // 获取餐次文本
  getMealTypeText: function(mealType) {
    const mealTypes = {
      'breakfast': '早餐',
      'lunch': '午餐',
      'dinner': '晚餐'
    }
    return mealTypes[mealType] || mealType
  },

  // 获取状态文本
  getStatusText: function(status) {
    const statusMap = {
      'pending': '待接单',
      'processing': '已确认',
      'completed': '已完成',
      'cancelled': '已撤销'
    }
    return statusMap[status] || status
  },

  // 返回上一页
  goBack: function() {
    wx.navigateBack()
  }
})
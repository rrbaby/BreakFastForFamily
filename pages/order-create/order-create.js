// pages/order-create/order-create.js
const app = getApp()
const db = wx.cloud.database()

Page({
  data: {
    userInfo: null,
    familyInfo: null,
    familyMembers: [], // 家庭成员列表
    menuItems: [], // 可选的菜单项
    selectedMember: null, // 选中的成员
    selectedItems: [], // 已选择的菜品
    totalPrice: '0.00', // 总价
    mealType: 'breakfast', // 餐次类型
    mealTypes: [
      { value: 'breakfast', name: '早餐' },
      { value: 'lunch', name: '午餐' },
      { value: 'dinner', name: '晚餐' }
    ],
    orderDate: '', // 订单日期
    notes: '', // 订单备注
    loading: true,
    submitting: false
  },

  onLoad: function(options) {
    console.log('!!!!!!!!!! order-create onLoad 开始 !!!!!!!!!!')
    console.log('options:', options)
    console.log('options 类型:', typeof options)

    // 检查登录状态
    if (!app.checkLogin()) {
      return
    }

    // 直接从 storage 获取数据
    const userInfo = wx.getStorageSync('userInfo')
    const currentFamilyId = app.getCurrentFamilyId()
    const userFamilies = app.getUserFamilies()

    console.log('从 storage 获取的 userInfo:', JSON.stringify(userInfo))
    console.log('userInfo 类型:', typeof userInfo)
    console.log('userInfo 是否为空:', userInfo === null || userInfo === undefined)
    if (userInfo) {
      console.log('userInfo 的所有 key:', Object.keys(userInfo))
      console.log('userInfo.nickname:', userInfo.nickname)
      console.log('userInfo.nickName:', userInfo.nickName)
      console.log('userInfo.avatar:', userInfo.avatar)
      console.log('userInfo.avatarUrl:', userInfo.avatarUrl)
      console.log('userInfo.openId:', userInfo.openId)
    }
    console.log('从 storage 获取的 currentFamilyId:', currentFamilyId)
    console.log('从 storage 获取的 userFamilies:', JSON.stringify(userFamilies))

    // 从 userFamilies 中查找当前家庭
    let familyInfo = null
    if (currentFamilyId && userFamilies && userFamilies.length > 0) {
      familyInfo = userFamilies.find(f => f.familyId === currentFamilyId)
    }

    console.log('查找的 familyInfo:', JSON.stringify(familyInfo))

    if (familyInfo) {
      console.log('familyInfo.familyName:', familyInfo.familyName)
    }

    this.setData({
      userInfo: userInfo,
      familyInfo: familyInfo,
      mealType: options.mealType || 'breakfast'
    })

    console.log('=== setData 后的数据 ===')
    console.log('this.data.userInfo:', JSON.stringify(this.data.userInfo))
    console.log('this.data.userInfo.nickname:', this.data.userInfo ? this.data.userInfo.nickname : 'undefined')
    console.log('this.data.userInfo.nickName:', this.data.userInfo ? this.data.userInfo.nickName : 'undefined')
    console.log('this.data.userInfo.avatar:', this.data.userInfo ? this.data.userInfo.avatar : 'undefined')
    console.log('this.data.userInfo.avatarUrl:', this.data.userInfo ? this.data.userInfo.avatarUrl : 'undefined')
    console.log('this.data.familyInfo:', JSON.stringify(this.data.familyInfo))

    // 设置订单日期（默认为今天）
    const today = new Date()
    const todayStr = today.toISOString().split('T')[0]
    this.setData({
      orderDate: todayStr
    })

    this.loadFamilyMembers()
    this.loadMenuItems()
  },

  onShow: function() {
    console.log('=== order-create 页面显示 ===')
    console.log('this.data.userInfo:', JSON.stringify(this.data.userInfo))
    console.log('this.data.familyInfo:', JSON.stringify(this.data.familyInfo))
    console.log('this.data.mealType:', this.data.mealType)

    // 强制重新设置数据，确保数据正确
    const userInfo = wx.getStorageSync('userInfo')
    const currentFamilyId = app.getCurrentFamilyId()
    const userFamilies = app.getUserFamilies()

    let familyInfo = null
    if (currentFamilyId && userFamilies && userFamilies.length > 0) {
      familyInfo = userFamilies.find(f => f.familyId === currentFamilyId)
    }

    console.log('=== onShow 重新获取的数据 ===')
    console.log('userInfo:', JSON.stringify(userInfo))
    console.log('familyInfo:', JSON.stringify(familyInfo))

    if (userInfo || familyInfo) {
      this.setData({
        userInfo: userInfo,
        familyInfo: familyInfo
      })
    }
  },

  // 加载家庭成员
  loadFamilyMembers: function() {
    var self = this
    console.log('=== 开始加载家庭成员 ===')

    db.collection('family_members').where({
      familyId: this.data.familyInfo.familyId,
      status: 'active'
    }).get().then(function(res) {
      console.log('=== 查询结果数量:', res.data.length)
      console.log('=== 原始数据:', JSON.stringify(res.data))

      // 去重处理
      var uniqueMembers = []
      var seenUserIds = []

      res.data.forEach(function(member) {
        console.log('--- 处理成员:', member.userId)
        console.log('nickname:', member.nickname)
        console.log('avatar:', member.avatar)
        console.log('avatar类型:', typeof member.avatar)
        console.log('avatar长度:', member.avatar ? member.avatar.length : 0)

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

          var memberData = {
            _id: member._id,
            userId: member.userId,
            nickname: member.nickname || '微信用户',
            identity: identityValue,
            avatar: member.avatar || '',
            role: member.role || 'member',
            joinTime: member.joinTime
          }

          console.log('成员最终数据:', memberData)

          uniqueMembers.push(memberData)
        }
      })

      console.log('=== 去重后成员列表 ===')
      console.log('成员数量:', uniqueMembers.length)

      self.setData({
        familyMembers: uniqueMembers,
        loading: false
      })
    }).catch(function(err) {
      console.error('=== 加载家庭成员失败 ===', err)
      self.setData({ loading: false })
    })
  },

  // 加载菜单项
  loadMenuItems: function() {
    console.log('=== 开始加载菜单项 ===')
    console.log('familyId:', this.data.familyInfo.familyId)

    db.collection('menus').where({
      familyId: this.data.familyInfo.familyId,
      status: 'active'
    }).get().then(res => {
      console.log('=== 菜单查询结果 ===')
      console.log('查询数量:', res.data.length)
      console.log('菜单数据:', JSON.stringify(res.data))

      this.setData({
        menuItems: res.data.map(item => {
          // price 单位是分，转换为元
          const priceInYuan = (item.price / 100).toFixed(2)
          return {
            ...item,
            selected: false,
            quantity: 1,
            itemNotes: '',
            priceDisplay: priceInYuan,
            priceInCents: item.price
          }
        })
      })
    }).catch(err => {
      console.error('加载菜单失败', err)
    })
  },

  // 选择餐次类型
  selectMealType: function(e) {
    const mealType = e.currentTarget.dataset.mealType
    this.setData({
      mealType: mealType,
      selectedMember: null,
      selectedItems: [],
      totalPrice: '0.00'
    })
    // 重新加载菜单（如果不同餐次有不同菜品）
    this.loadMenuItems()
  },

  // 选择成员
  selectMember: function(e) {
    const member = e.currentTarget.dataset.member
    this.setData({
      selectedMember: member
    })
  },

  // 选择/取消选择菜品
  toggleMenuItem: function(e) {
    const itemId = e.currentTarget.dataset.id
    const menuItems = this.data.menuItems.map(item => {
      if (item._id === itemId) {
        return { ...item, selected: !item.selected }
      }
      return item
    })

    this.setData({ menuItems })
    this.updateSelectedItems()
  },

  // 更新菜品数量
  updateQuantity: function(e) {
    const itemId = e.currentTarget.dataset.id
    const type = e.currentTarget.dataset.type // 'increase' or 'decrease'
    
    const menuItems = this.data.menuItems.map(item => {
      if (item._id === itemId && item.selected) {
        let newQuantity = item.quantity
        if (type === 'increase') {
          newQuantity += 1
        } else if (type === 'decrease' && item.quantity > 1) {
          newQuantity -= 1
        }
        return { ...item, quantity: newQuantity }
      }
      return item
    })

    this.setData({ menuItems })
    this.updateSelectedItems()
  },

  // 更新菜品备注
  updateItemNotes: function(e) {
    const itemId = e.currentTarget.dataset.id
    const notes = e.detail.value
    
    const menuItems = this.data.menuItems.map(item => {
      if (item._id === itemId) {
        return { ...item, itemNotes: notes }
      }
      return item
    })

    this.setData({ menuItems })
  },

  // 更新订单备注
  updateOrderNotes: function(e) {
    this.setData({
      notes: e.detail.value
    })
  },

  // 更新已选择的菜品列表
  updateSelectedItems: function() {
    const selectedItems = this.data.menuItems
      .filter(item => item.selected)
      .map(item => {
        // 使用原始的分值计算
        const unitPriceInCents = item.priceInCents || item.price
        const totalPriceInCents = unitPriceInCents * item.quantity
        return {
          menuItemId: item._id,
          name: item.name,
          price: unitPriceInCents, // 单位：分
          quantity: item.quantity,
          notes: item.itemNotes,
          totalPrice: totalPriceInCents // 单位：分
        }
      })

    // 计算总价（分）并转换为元
    const totalPriceInCents = selectedItems.reduce((total, item) => total + item.totalPrice, 0)
    const totalPriceInYuan = (totalPriceInCents / 100).toFixed(2)

    this.setData({
      selectedItems,
      totalPrice: totalPriceInYuan
    })
  },

  // 计算总价（分）
  calculateTotalPrice: function() {
    return this.data.selectedItems.reduce((total, item) => {
      return total + item.totalPrice
    }, 0)
  },

  // 提交订单
  submitOrder: function() {
    if (this.data.selectedItems.length === 0) {
      wx.showToast({
        title: '请选择菜品',
        icon: 'none'
      })
      return
    }

    // 检查用户信息是否完整
    const userInfo = this.data.userInfo || wx.getStorageSync('userInfo')
    if (!userInfo || !userInfo.openId) {
      wx.showToast({
        title: '用户信息不完整，请重新登录',
        icon: 'none'
      })
      setTimeout(() => {
        wx.reLaunch({
          url: '/pages/login/login'
        })
      }, 1500)
      return
    }

    if (this.data.submitting) return

    this.setData({ submitting: true })

    const orderData = {
      familyId: this.data.familyInfo.familyId,
      userId: userInfo.openId,
      userName: userInfo.nickname,
      mealType: this.data.mealType,
      orderDate: this.data.orderDate,
      items: this.data.selectedItems,
      totalPrice: this.calculateTotalPrice(),
      notes: this.data.notes,
      status: 'pending',
      createdAt: db.serverDate(),
      updatedAt: db.serverDate()
    }

    console.log('提交订单数据:', orderData)
    console.log('userId:', orderData.userId)
    console.log('userName:', orderData.userName)

    // 提交订单到数据库
    db.collection('orders').add({
      data: orderData
    }).then(res => {
      console.log('订单创建成功:', res)

      // 发送微信通知给主厨
      this.sendChefNotification(orderData)

      wx.showToast({
        title: '下单成功',
        icon: 'success'
      })

      // 返回订单页面
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    }).catch(err => {
      console.error('下单失败:', err)
      wx.showToast({
        title: '下单失败',
        icon: 'none'
      })
      this.setData({ submitting: false })
    })
  },

  // 发送通知给主厨
  sendChefNotification: function(orderData) {
    console.log('调用云函数发送通知:', orderData)

    wx.cloud.callFunction({
      name: 'sendNotification',
      data: {
        familyId: this.data.familyInfo.familyId,
        userId: this.data.userInfo.openId,
        orderId: orderData._id || orderData.orderId,
        type: 'order_created'
      }
    }).then(res => {
      console.log('通知发送成功:', res.result)
    }).catch(err => {
      console.error('通知发送失败:', err)
    })
  },

  // 返回上一页
  goBack: function() {
    wx.navigateBack()
  },

  // 切换家庭
  switchFamily: function() {
    wx.navigateTo({
      url: '/pages/family-switch/family-switch'
    })
  }
})
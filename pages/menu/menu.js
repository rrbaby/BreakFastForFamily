// pages/menu/menu.js
const app = getApp()
const db = wx.cloud.database()

Page({
  data: {
    userInfo: null,
    familyInfo: null,
    menuList: [], // 菜单列表
    menuItems: [], // 当前显示的菜单项
    mealTypes: [
      { key: 'breakfast', name: '早餐' },
      { key: 'lunch', name: '午餐' },
      { key: 'dinner', name: '晚餐' }
    ], // 餐次类型
    selectedMealType: 'breakfast', // 当前选中的餐次
    currentMealTypeName: '早餐', // 当前餐次的显示名称
    categories: ['全部', '热菜', '凉菜', '主食', '汤品', '甜点', '饮品'], // 分类
    selectedCategory: '全部',
    searchKeyword: '',
    loading: true,
    hasMenuManagePermission: false,
    showDetail: false, // 是否显示详情弹窗
    selectedItem: null, // 当前选中的菜品
    orderedItems: [], // 当前已点的菜品
    orderedCount: 0 // 已点菜品总数
  },

  onLoad: function(options) {
    // 检查登录状态
    if (!app.checkLogin()) {
      return
    }

    // 从参数获取餐次，默认早餐
    const mealType = options.mealType || 'breakfast'

    this.setData({
      userInfo: app.getUserInfo(),
      familyInfo: app.getFamilyInfo(),
      hasMenuManagePermission: app.checkPermission('menu'),
      selectedMealType: mealType,
      currentMealTypeName: this.getMealTypeName(mealType)
    })

    this.loadMenuData()
    this.loadOrderedItems() // 加载已点菜品
  },

  onShow: function() {
    // 页面显示时重新加载数据
    if (app.getUserInfo() && app.getFamilyInfo()) {
      this.loadMenuData()
      this.loadOrderedItems() // 刷新已点菜品
    }
  },

  // 加载菜单数据
  loadMenuData: function() {
    if (!this.data.familyInfo) {
      console.error('loadMenuData - 未找到家庭信息')
      return
    }

    this.setData({ loading: true })

    db.collection('menus').where({
      familyId: this.data.familyInfo.familyId,
      mealType: this.data.selectedMealType,
      status: 'active'
    }).orderBy('sort', 'asc').get().then(res => {
      // 格式化价格（分转元）
      const formattedMenuList = res.data.map(item => ({
        ...item,
        priceDisplay: this.formatPrice(item.price)
      }))

      this.setData({
        menuList: formattedMenuList,
        loading: false
      })
      // 更新显示的菜单项
      this.updateMenuItems()
    }).catch(err => {
      console.error('加载菜单失败', err)
      this.setData({ loading: false })
    })
  },

  // 格式化价格（分转元）
  formatPrice: function(priceInFen) {
    if (!priceInFen && priceInFen !== 0) return '0.00'
    return (priceInFen / 100).toFixed(2)
  },

  // 获取餐次名称
  getMealTypeName: function(mealType) {
    const mealTypeObj = this.data.mealTypes.find(m => m.key === mealType)
    return mealTypeObj ? mealTypeObj.name : ''
  },

  // 切换餐次
  switchMealType: function(e) {
    const mealType = e.currentTarget.dataset.mealtype
    if (mealType === this.data.selectedMealType) {
      return
    }

    this.setData({
      selectedMealType: mealType,
      currentMealTypeName: this.getMealTypeName(mealType)
    })

    this.loadMenuData()
  },

  // 更新显示的菜单项（考虑分类和搜索）
  updateMenuItems: function() {
    let filteredList = this.data.menuList

    // 按分类筛选
    if (this.data.selectedCategory !== '全部') {
      filteredList = filteredList.filter(item => item.category === this.data.selectedCategory)
    }

    // 按关键词搜索
    if (this.data.searchKeyword.trim()) {
      const keyword = this.data.searchKeyword.toLowerCase()
      filteredList = filteredList.filter(item =>
        item.name.toLowerCase().includes(keyword) ||
        (item.description && item.description.toLowerCase().includes(keyword))
      )
    }

    this.setData({
      menuItems: filteredList
    })
  },

  // 选择分类
  selectCategory: function(e) {
    const category = e.currentTarget.dataset.category
    this.setData({
      selectedCategory: category
    })
    this.updateMenuItems()
  },

  // 搜索菜品
  onSearchInput: function(e) {
    this.setData({
      searchKeyword: e.detail.value
    })
    this.updateMenuItems()
  },

  // 显示菜品详情
  showMenuDetail: function(e) {
    const item = e.currentTarget.dataset.item

    // 加载点餐次数
    this.loadOrderCount(item).then(orderCount => {
      this.setData({
        showDetail: true,
        selectedItem: {
          ...item,
          orderCount: orderCount
        }
      })
    })
  },

  // 加载点餐次数
  loadOrderCount: function(menuItem) {
    return new Promise((resolve) => {
      // 先从订单记录统计
      db.collection('orders').where({
        'items.menuId': menuItem._id
      }).count().then(res => {
        resolve(res.total || 0)
      }).catch(err => {
        console.error('获取点餐次数失败', err)
        resolve(0)
      })
    })
  },

  // 关闭详情弹窗
  closeDetail: function() {
    this.setData({
      showDetail: false,
      selectedItem: null
    })
  },

  // 从详情页点餐
  quickOrderFromDetail: function() {
    const item = this.data.selectedItem
    if (!item) return

    this.closeDetail()

    // 添加到已点菜品列表
    const menuItem = this.data.menuItems.find(menu => menu._id === item._id) || item
    const orderedItems = this.data.orderedItems

    // 检查是否已点
    const existingIndex = orderedItems.findIndex(i => i._id === item._id)
    if (existingIndex >= 0) {
      // 已点过，数量+1
      orderedItems[existingIndex].quantity = (orderedItems[existingIndex].quantity || 1) + 1
    } else {
      // 新点
      orderedItems.push({
        ...menuItem,
        quantity: 1
      })
    }

    this.setData({
      orderedItems: orderedItems,
      orderedCount: orderedItems.reduce((sum, i) => sum + (i.quantity || 1), 0)
    })
    this.saveOrderedItems()

    wx.showToast({
      title: '已添加',
      icon: 'success'
    })
  },

  // 快速点餐
  quickOrder: function(e) {
    const menuId = e.currentTarget.dataset.id
    if (!menuId) {
      wx.showToast({
        title: '菜品ID无效',
        icon: 'none'
      })
      return
    }

    // 添加到已点菜品列表
    const menuItem = this.data.menuItems.find(item => item._id === menuId)
    if (!menuItem) return

    const orderedItems = this.data.orderedItems

    // 检查是否已点
    const existingIndex = orderedItems.findIndex(item => item._id === menuId)
    if (existingIndex >= 0) {
      // 已点过，数量+1
      orderedItems[existingIndex].quantity = (orderedItems[existingIndex].quantity || 1) + 1
    } else {
      // 新点
      orderedItems.push({
        ...menuItem,
        quantity: 1
      })
    }

    this.setData({
      orderedItems: orderedItems,
      orderedCount: orderedItems.reduce((sum, item) => sum + (item.quantity || 1), 0)
    })
    this.saveOrderedItems()

    wx.showToast({
      title: '已添加',
      icon: 'success'
    })
  },

  // 加载已点菜品
  loadOrderedItems: function() {
    // 从缓存或本地存储加载
    try {
      const orderedData = wx.getStorageSync('orderedItems') || []
      this.setData({
        orderedItems: orderedData,
        orderedCount: orderedData.reduce((sum, item) => sum + (item.quantity || 1), 0)
      })
    } catch (err) {
      console.error('加载已点菜品失败', err)
    }
  },

  // 保存已点菜品
  saveOrderedItems: function() {
    try {
      wx.setStorageSync('orderedItems', this.data.orderedItems)
    } catch (err) {
      console.error('保存已点菜品失败', err)
    }
  },

  // 查看已点菜品
  showOrderedItems: function() {
    if (this.data.orderedCount === 0) {
      wx.showToast({
        title: '暂未点菜',
        icon: 'none'
      })
      return
    }

    // 显示已点菜品列表弹窗
    this.setData({
      showOrderedList: true
    })
  },

  // 清空已点菜品
  clearOrderedItems: function() {
    wx.showModal({
      title: '确认清空',
      content: '确定要清空已点菜品吗？',
      success: res => {
        if (res.confirm) {
          this.setData({
            orderedItems: [],
            orderedCount: 0,
            showOrderedList: false
          })
          this.saveOrderedItems()
          wx.showToast({
            title: '已清空',
            icon: 'success'
          })
        }
      }
    })
  },

  // 关闭已点菜品列表
  closeOrderedList: function() {
    this.setData({
      showOrderedList: false
    })
  },

  // 增加菜品数量
  increaseQuantity: function(e) {
    const index = e.currentTarget.dataset.index
    const orderedItems = this.data.orderedItems
    orderedItems[index].quantity = (orderedItems[index].quantity || 1) + 1

    this.setData({
      orderedItems: orderedItems,
      orderedCount: orderedItems.reduce((sum, item) => sum + (item.quantity || 1), 0)
    })
    this.saveOrderedItems()
  },

  // 减少菜品数量
  decreaseQuantity: function(e) {
    const index = e.currentTarget.dataset.index
    const orderedItems = this.data.orderedItems

    if (orderedItems[index].quantity <= 1) {
      // 数量为1时，从列表中移除
      orderedItems.splice(index, 1)
    } else {
      orderedItems[index].quantity--
    }

    this.setData({
      orderedItems: orderedItems,
      orderedCount: orderedItems.reduce((sum, item) => sum + (item.quantity || 1), 0)
    })
    this.saveOrderedItems()
  },

  // 提交订单
  submitOrder: function() {
    if (this.data.orderedCount === 0) {
      wx.showToast({
        title: '请先点菜',
        icon: 'none'
      })
      return
    }

    // 保存订单到数据库
    const orderData = {
      familyId: this.data.familyInfo.familyId,
      userId: this.data.userInfo._id,
      userName: this.data.userInfo.name,
      items: this.data.orderedItems.map(item => ({
        menuId: item._id,
        name: item.name,
        quantity: item.quantity,
        mealType: item.mealType
      })),
      totalItems: this.data.orderedCount,
      status: 'pending',
      createTime: new Date(),
      updateTime: new Date()
    }

    db.collection('orders').add({
      data: orderData
    }).then(() => {
      // 清空已点菜品
      this.setData({
        orderedItems: [],
        orderedCount: 0,
        showOrderedList: false
      })
      this.saveOrderedItems()

      wx.showToast({
        title: '提交成功',
        icon: 'success'
      })

      // 跳转到订单页面
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/orders/orders'
        })
      }, 1500)
    }).catch(err => {
      console.error('提交订单失败', err)
      wx.showToast({
        title: '提交失败',
        icon: 'none'
      })
    })
  },

  // 编辑菜品（管理员权限）
  editMenuItem: function(e) {
    if (!this.data.hasMenuManagePermission) {
      wx.showToast({
        title: '无权限编辑菜品',
        icon: 'none'
      })
      return
    }

    const itemId = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/admin/menu-manage/menu-manage?action=edit&id=${itemId}`
    })
  },

  // 预览图片
  previewImage: function(e) {
    const index = e.currentTarget.dataset.index
    const menuItem = this.data.menuItems[index]

    if (menuItem && menuItem.imageUrl) {
      wx.previewImage({
        current: menuItem.imageUrl,
        urls: [menuItem.imageUrl]
      })
    }
  },

  // 切换菜品状态（上架/下架）
  toggleItemStatus: function(e) {
    if (!this.data.hasMenuManagePermission) {
      wx.showToast({
        title: '无权限操作',
        icon: 'none'
      })
      return
    }

    const itemId = e.currentTarget.dataset.id
    const menuItem = this.data.menuList.find(item => item._id === itemId)

    if (!menuItem) return

    const newStatus = menuItem.status === 'active' ? 'inactive' : 'active'

    db.collection('menus').doc(itemId).update({
      data: {
        status: newStatus,
        updatedAt: db.serverDate()
      }
    }).then(() => {
      // 更新本地数据
      const updatedList = this.data.menuList.map(item => {
        if (item._id === itemId) {
          return { ...item, status: newStatus }
        }
        return item
      })

      this.setData({
        menuList: updatedList
      })

      this.updateMenuItems()

      wx.showToast({
        title: newStatus === 'active' ? '已上架' : '已下架',
        icon: 'success'
      })
    }).catch(err => {
      console.error('更新菜品状态失败', err)
      wx.showToast({
        title: '操作失败',
        icon: 'none'
      })
    })
  },

  // 刷新数据
  onPullDownRefresh: function() {
    this.loadMenuData().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  // 分享功能
  onShareAppMessage: function() {
    const mealTypeName = this.data.mealTypes.find(m => m.key === this.data.selectedMealType)?.name || '菜单'
    return {
      title: `${this.data.familyInfo.familyName}的${mealTypeName}`,
      path: `/pages/menu/menu?mealType=${this.data.selectedMealType}`
    }
  }
})
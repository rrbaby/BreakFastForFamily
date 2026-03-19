const app = getApp()

Page({
  data: {
    currentTab: 'hot_dishes', // 当前选中的统计类型
    dateRange: {
      startDate: '',
      endDate: ''
    },
    hotDishes: [], // 热门菜品数据
    memberPreferences: [], // 个人喜好数据
    mealFrequency: {}, // 点餐频次数据
    orderTrends: {}, // 订单趋势数据
    loading: false,
    hasPermission: false
  },

  onLoad: function(options) {
    // 检查权限
    this.checkPermission()
    
    // 设置默认日期范围（最近30天）
    const endDate = new Date()
    const startDate = new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000)
    
    this.setData({
      'dateRange.startDate': this.formatDate(startDate),
      'dateRange.endDate': this.formatDate(endDate)
    })
    
    // 加载数据
    this.loadStatsData()
  },

  // 检查权限
  checkPermission: function() {
    const currentFamily = app.globalData.currentFamily
    const currentMember = app.globalData.currentMember
    
    if (currentMember && currentMember.permissions) {
      const hasPermission = currentMember.permissions.includes('statistics')
      this.setData({ hasPermission })
      
      if (!hasPermission) {
        wx.showToast({
          title: '没有查看统计的权限',
          icon: 'none'
        })
      }
    }
  },

  // 切换统计类型
  switchTab: function(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({
      currentTab: tab
    })
    this.loadStatsData()
  },

  // 选择日期范围
  onDateChange: function(e) {
    const { field } = e.currentTarget.dataset
    const value = e.detail.value
    
    this.setData({
      [`dateRange.${field}`]: value
    })
    
    // 延迟加载数据，避免频繁请求
    clearTimeout(this.dateChangeTimer)
    this.dateChangeTimer = setTimeout(() => {
      this.loadStatsData()
    }, 500)
  },

  // 加载统计数据
  loadStatsData: function() {
    if (!this.data.hasPermission) return
    
    this.setData({ loading: true })
    
    const { currentTab, dateRange } = this.data
    const currentFamily = app.globalData.currentFamily
    
    if (!currentFamily) {
      this.setData({ loading: false })
      return
    }
    
    wx.cloud.callFunction({
      name: 'getStats',
      data: {
        familyId: currentFamily._id,
        type: currentTab,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate
      }
    }).then(res => {
      if (res.result.success) {
        this.handleStatsData(currentTab, res.result.data)
      } else {
        wx.showToast({
          title: res.result.message || '加载失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      console.error('加载统计数据失败:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }).finally(() => {
      this.setData({ loading: false })
    })
  },

  // 处理统计数据
  handleStatsData: function(type, data) {
    switch (type) {
      case 'hot_dishes':
        this.setData({ hotDishes: data.hotDishes || [] })
        break
        
      case 'member_preferences':
        this.setData({ memberPreferences: data || [] })
        break
        
      case 'meal_frequency':
        this.setData({ mealFrequency: data || {} })
        break
        
      case 'order_trends':
        this.setData({ orderTrends: data || {} })
        break
    }
  },

  // 格式化日期
  formatDate: function(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  // 导出数据
  exportData: function() {
    if (!this.data.hasPermission) return
    
    const { currentTab, hotDishes, memberPreferences, mealFrequency, orderTrends } = this.data
    let exportData = {}
    let fileName = ''
    
    switch (currentTab) {
      case 'hot_dishes':
        exportData = hotDishes
        fileName = '热门菜品统计'
        break
        
      case 'member_preferences':
        exportData = memberPreferences
        fileName = '个人喜好统计'
        break
        
      case 'meal_frequency':
        exportData = mealFrequency
        fileName = '点餐频次统计'
        break
        
      case 'order_trends':
        exportData = orderTrends
        fileName = '订单趋势统计'
        break
    }
    
    // 在实际环境中，这里应该调用文件系统API保存文件
    // 这里简单显示导出成功提示
    wx.showToast({
      title: `${fileName}导出成功`,
      icon: 'success'
    })
  }
})
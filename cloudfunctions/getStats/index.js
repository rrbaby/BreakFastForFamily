const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// 数据统计云函数
exports.main = async (event, context) => {
  const { familyId, type, startDate, endDate, limit = 10 } = event
  
  try {
    const db = cloud.database()
    const _ = db.command
    
    // 构建时间范围查询条件
    const dateFilter = {}
    if (startDate && endDate) {
      dateFilter.orderDate = _.gte(new Date(startDate)).and(_.lte(new Date(endDate)))
    }
    
    switch (type) {
      case 'hot_dishes': // 热门菜品分析
        return await getHotDishesStats(familyId, dateFilter, limit)
        
      case 'member_preferences': // 个人喜好统计
        return await getMemberPreferences(familyId, dateFilter)
        
      case 'meal_frequency': // 点餐频次统计
        return await getMealFrequency(familyId, dateFilter)
        
      case 'order_trends': // 订单趋势分析
        return await getOrderTrends(familyId, dateFilter)
        
      default:
        return {
          success: false,
          message: '未知的统计类型'
        }
    }
    
  } catch (error) {
    console.error('获取统计信息异常:', error)
    return {
      success: false,
      message: '获取统计信息异常',
      error: error.message
    }
  }
}

// 热门菜品分析
async function getHotDishesStats(familyId, dateFilter, limit) {
  const db = cloud.database()
  const _ = db.command
  
  // 获取订单数据
  const orderRes = await db.collection('orders').where({
    familyId: familyId,
    status: _.in(['accepted', 'completed']),
    ...dateFilter
  }).get()
  
  if (orderRes.data.length === 0) {
    return {
      success: true,
      data: {
        hotDishes: [],
        totalOrders: 0,
        totalDishes: 0
      }
    }
  }
  
  const orderIds = orderRes.data.map(order => order._id)
  
  // 获取订单项数据
  const orderItemsRes = await db.collection('order_items').where({
    orderId: _.in(orderIds)
  }).get()
  
  // 统计菜品数量
  const dishStats = {}
  orderItemsRes.data.forEach(item => {
    if (!dishStats[item.menuId]) {
      dishStats[item.menuId] = {
        menuId: item.menuId,
        totalQuantity: 0,
        totalOrders: 0
      }
    }
    dishStats[item.menuId].totalQuantity += item.quantity
    dishStats[item.menuId].totalOrders++
  })
  
  // 获取菜品信息
  const menuIds = Object.keys(dishStats)
  const menuRes = await db.collection('menus').where({
    _id: _.in(menuIds)
  }).get()
  
  const menuMap = {}
  menuRes.data.forEach(menu => {
    menuMap[menu._id] = menu
  })
  
  // 构建结果
  const hotDishes = Object.values(dishStats)
    .map(stats => ({
      ...stats,
      menuInfo: menuMap[stats.menuId] || { name: '未知菜品' },
      popularity: Math.round((stats.totalOrders / orderRes.data.length) * 100)
    }))
    .sort((a, b) => b.totalQuantity - a.totalQuantity)
    .slice(0, limit)
  
  return {
    success: true,
    data: {
      hotDishes: hotDishes,
      totalOrders: orderRes.data.length,
      totalDishes: orderItemsRes.data.reduce((sum, item) => sum + item.quantity, 0),
      period: dateFilter.orderDate ? 'custom' : 'all'
    }
  }
}

// 个人喜好统计
async function getMemberPreferences(familyId, dateFilter) {
  const db = cloud.database()
  const _ = db.command
  
  // 获取家庭成员
  const membersRes = await db.collection('family_members').where({
    familyId: familyId,
    status: 'active'
  }).get()
  
  if (membersRes.data.length === 0) {
    return {
      success: true,
      data: []
    }
  }
  
  // 获取订单数据
  const orderRes = await db.collection('orders').where({
    familyId: familyId,
    status: _.in(['accepted', 'completed']),
    ...dateFilter
  }).get()
  
  const memberPreferences = []
  
  for (const member of membersRes.data) {
    // 获取该成员的订单
    const memberOrders = orderRes.data.filter(order => order.userId === member.userId)
    
    if (memberOrders.length === 0) {
      memberPreferences.push({
        memberInfo: member,
        totalOrders: 0,
        favoriteDishes: [],
        mealTypeDistribution: { breakfast: 0, lunch: 0, dinner: 0 }
      })
      continue
    }
    
    // 获取订单项数据
    const orderIds = memberOrders.map(order => order._id)
    const orderItemsRes = await db.collection('order_items').where({
      orderId: _.in(orderIds)
    }).get()
    
    // 统计菜品喜好
    const dishStats = {}
    orderItemsRes.data.forEach(item => {
      if (!dishStats[item.menuId]) {
        dishStats[item.menuId] = {
          menuId: item.menuId,
          totalQuantity: 0,
          totalOrders: 0
        }
      }
      dishStats[item.menuId].totalQuantity += item.quantity
      dishStats[item.menuId].totalOrders++
    })
    
    // 获取菜品信息
    const menuIds = Object.keys(dishStats)
    const menuRes = await db.collection('menus').where({
      _id: _.in(menuIds)
    }).get()
    
    const menuMap = {}
    menuRes.data.forEach(menu => {
      menuMap[menu._id] = menu
    })
    
    // 统计餐次分布
    const mealTypeDistribution = { breakfast: 0, lunch: 0, dinner: 0 }
    memberOrders.forEach(order => {
      mealTypeDistribution[order.mealType]++
    })
    
    // 构建最爱菜品列表
    const favoriteDishes = Object.values(dishStats)
      .map(stats => ({
        ...stats,
        menuInfo: menuMap[stats.menuId] || { name: '未知菜品' }
      }))
      .sort((a, b) => b.totalQuantity - a.totalQuantity)
      .slice(0, 3) // 取前3个最爱菜品
    
    memberPreferences.push({
      memberInfo: member,
      totalOrders: memberOrders.length,
      favoriteDishes: favoriteDishes,
      mealTypeDistribution: mealTypeDistribution
    })
  }
  
  return {
    success: true,
    data: memberPreferences
  }
}

// 点餐频次统计
async function getMealFrequency(familyId, dateFilter) {
  const db = cloud.database()
  const _ = db.command
  
  // 获取订单数据
  const orderRes = await db.collection('orders').where({
    familyId: familyId,
    status: _.in(['accepted', 'completed']),
    ...dateFilter
  }).get()
  
  // 统计餐次分布
  const mealTypeStats = { breakfast: 0, lunch: 0, dinner: 0 }
  orderRes.data.forEach(order => {
    mealTypeStats[order.mealType]++
  })
  
  // 统计每日点餐趋势
  const dailyStats = {}
  orderRes.data.forEach(order => {
    const date = new Date(order.orderDate).toISOString().split('T')[0]
    if (!dailyStats[date]) {
      dailyStats[date] = { breakfast: 0, lunch: 0, dinner: 0, total: 0 }
    }
    dailyStats[date][order.mealType]++
    dailyStats[date].total++
  })
  
  return {
    success: true,
    data: {
      mealTypeDistribution: mealTypeStats,
      dailyTrends: Object.entries(dailyStats).map(([date, stats]) => ({
        date: date,
        ...stats
      })).sort((a, b) => new Date(a.date) - new Date(b.date)),
      totalOrders: orderRes.data.length
    }
  }
}

// 订单趋势分析
async function getOrderTrends(familyId, dateFilter) {
  const db = cloud.database()
  const _ = db.command
  
  // 获取订单数据
  const orderRes = await db.collection('orders').where({
    familyId: familyId,
    ...dateFilter
  }).get()
  
  // 统计订单状态分布
  const statusStats = { pending: 0, accepted: 0, completed: 0, cancelled: 0 }
  orderRes.data.forEach(order => {
    statusStats[order.status]++
  })
  
  // 统计每周趋势
  const weeklyStats = {}
  orderRes.data.forEach(order => {
    const date = new Date(order.orderDate)
    const weekStart = new Date(date.setDate(date.getDate() - date.getDay()))
    const weekKey = weekStart.toISOString().split('T')[0]
    
    if (!weeklyStats[weekKey]) {
      weeklyStats[weekKey] = {
        week: weekKey,
        orders: 0,
        completed: 0,
        totalAmount: 0
      }
    }
    
    weeklyStats[weekKey].orders++
    if (order.status === 'completed') {
      weeklyStats[weekKey].completed++
    }
    weeklyStats[weekKey].totalAmount += order.totalAmount
  })
  
  return {
    success: true,
    data: {
      statusDistribution: statusStats,
      weeklyTrends: Object.values(weeklyStats).sort((a, b) => new Date(a.week) - new Date(b.week)),
      totalOrders: orderRes.data.length,
      completionRate: Math.round((statusStats.completed / orderRes.data.length) * 100)
    }
  }
}
// app.js
App({
  onLaunch: function () {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        env: 'cloud1-1g9qkzur6dbff10a', // 云开发环境ID
        traceUser: true,
      })
    }

    this.globalData = {
      userInfo: null, // 用户基本信息
      currentFamilyId: null, // 当前激活的家庭ID
      userFamilies: [], // 用户所属的所有家庭列表
      currentUser: null // 兼容旧版（逐步废弃）
    }

    // 检查用户是否已登录
    var userInfo = wx.getStorageSync('userInfo')
    var currentFamilyId = wx.getStorageSync('currentFamilyId')
    var userFamilies = wx.getStorageSync('userFamilies')

    if (userInfo) {
      this.globalData.userInfo = userInfo
    }
    if (currentFamilyId) {
      this.globalData.currentFamilyId = currentFamilyId
    }
    if (userFamilies) {
      this.globalData.userFamilies = userFamilies
    }

    // 兼容旧版
    var currentUser = wx.getStorageSync('currentUser')
    if (currentUser) {
      this.globalData.currentUser = currentUser
    }
  },

  // 页面找不到的错误处理
  onPageNotFound: function(res) {
    console.error('页面找不到:', res.path)
    console.error('完整信息:', res)

    // 重定向到首页
    wx.reLaunch({
      url: '/pages/index/index'
    })
  },

  // 获取用户 openid
  getUserOpenId: function(callback) {
    wx.cloud.callFunction({
      name: 'login',
      success: function(res) {
        var openId = res.result.openid
        callback(openId)
      },
      fail: function(err) {
        console.error('获取 openid 失败', err)
        wx.showToast({
          title: '登录失败',
          icon: 'none'
        })
      }
    })
  },

  // 设置用户信息（新版）
  setUserInfo: function(userInfo) {
    this.globalData.userInfo = userInfo
    wx.setStorageSync('userInfo', userInfo)
  },

  // 获取用户信息（新版）
  getUserInfo: function() {
    return this.globalData.userInfo || wx.getStorageSync('userInfo')
  },

  // 设置当前激活的家庭ID
  setCurrentFamilyId: function(familyId) {
    this.globalData.currentFamilyId = familyId
    wx.setStorageSync('currentFamilyId', familyId)
  },

  // 获取当前激活的家庭ID
  getCurrentFamilyId: function() {
    return this.globalData.currentFamilyId || wx.getStorageSync('currentFamilyId')
  },

  // 获取当前家庭信息
  getFamilyInfo: function() {
    var currentFamilyId = this.getCurrentFamilyId()
    if (!currentFamilyId) {
      return null
    }
    return this.getFamilyInfoById(currentFamilyId)
  },

  // 设置当前家庭信息
  setFamilyInfo: function(familyInfo) {
    // 这是一个辅助方法，实际的 familyInfo 存储在 userFamilies 数组中
    // 调用 addFamily 来更新
    this.addFamily(familyInfo)
  },

  // 设置用户家庭列表
  setUserFamilies: function(userFamilies) {
    this.globalData.userFamilies = userFamilies
    wx.setStorageSync('userFamilies', userFamilies)
  },

  // 获取用户家庭列表
  getUserFamilies: function() {
    return this.globalData.userFamilies || wx.getStorageSync('userFamilies') || []
  },

  // 添加家庭到用户列表
  addFamily: function(family) {
    var userFamilies = this.getUserFamilies()
    var exists = userFamilies.find(function(f) {
      return f.familyId === family.familyId
    })
    if (!exists) {
      // 不存在则添加
      userFamilies.push(family)
      this.setUserFamilies(userFamilies)
    } else {
      // 已存在则更新（更新 isSuperAdmin、role、permissions 等字段）
      var index = userFamilies.indexOf(exists)
      userFamilies[index] = family
      this.setUserFamilies(userFamilies)
    }
  },

  // 根据familyId获取家庭信息
  getFamilyInfoById: function(familyId) {
    var userFamilies = this.getUserFamilies()
    return userFamilies.find(function(f) {
      return f.familyId === familyId
    }) || null
  },

  // 获取当前家庭信息
  getFamilyInfo: function() {
    var familyId = this.getCurrentFamilyId()
    if (!familyId) return null
    return this.getFamilyInfoById(familyId)
  },

  // 设置家庭信息（兼容旧版，实际是设置当前家庭）
  setFamilyInfo: function(familyInfo) {
    this.addFamily(familyInfo)
    this.setCurrentFamilyId(familyInfo.familyId)
  },

  // 清除用户信息
  clearUserInfo: function() {
    this.globalData.userInfo = null
    this.globalData.currentFamilyId = null
    this.globalData.userFamilies = []
    wx.removeStorageSync('userInfo')
    wx.removeStorageSync('currentFamilyId')
    wx.removeStorageSync('userFamilies')
  },

  // 检查登录状态，未登录则跳转到登录页
  checkLogin: function() {
    var userInfo = this.getUserInfo()
    var currentFamilyId = this.getCurrentFamilyId()

    if (!userInfo) {
      wx.reLaunch({
        url: '/pages/login/login'
      })
      return false
    }

    // 如果用户已登录但没有激活家庭，跳转到家庭选择页
    if (!currentFamilyId) {
      wx.reLaunch({
        url: '/pages/family-select/family-select'
      })
      return false
    }

    return true
  },

  // 检查权限
  checkPermission: function(permission) {
    var familyInfo = this.getFamilyInfo()
    if (!familyInfo || !familyInfo.permissions) {
      return false
    }

    return familyInfo.permissions.indexOf(permission) !== -1
  },

  // 兼容旧版方法（逐步废弃）
  setCurrentUser: function(userInfo) {
    this.globalData.currentUser = userInfo
    wx.setStorageSync('currentUser', userInfo)
  },

  getCurrentUser: function() {
    return this.globalData.currentUser || wx.getStorageSync('currentUser')
  },

  clearCurrentUser: function() {
    this.globalData.currentUser = null
    wx.removeStorageSync('currentUser')
  }
})

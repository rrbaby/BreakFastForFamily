// pages/identity-select/identity-select.js
const app = getApp()
const db = wx.cloud.database()

Page({
  data: {
    identityList: [], // 身份标签列表
    selectedIdentity: null,
    userInfo: null,
    loading: true,
    mode: 'create', // create: 注册模式, join: 加入家庭模式
    pendingFamilyId: null, // 待设置身份的家庭ID
    pendingFamilyName: null // 待设置身份的家庭名称
  },

  onLoad: function(options) {
    const userInfo = app.getUserInfo()
    console.log('identity-select onLoad - userInfo:', userInfo)
    console.log('identity-select onLoad - options:', options)

    if (!userInfo) {
      console.log('用户未登录，跳转到登录页')
      wx.reLaunch({
        url: '/pages/login/login'
      })
      return
    }

    this.setData({
      userInfo: userInfo
    })

    // 检查模式：从URL参数或本地存储获取
    const mode = options.mode || wx.getStorageSync('identityMode') || 'create'
    this.setData({
      mode: mode
    })

    // 如果是加入家庭模式，获取待设置的家庭信息
    if (mode === 'join') {
      const pendingFamilyId = wx.getStorageSync('pendingFamilyId')
      const pendingFamilyName = wx.getStorageSync('pendingFamilyName')

      if (pendingFamilyId) {
        this.setData({
          pendingFamilyId: pendingFamilyId,
          pendingFamilyName: pendingFamilyName
        })
      }
    }

    this.loadIdentityList()
  },

  // 加载身份列表
  loadIdentityList: function() {
    // 先从云函数获取身份配置
    wx.cloud.callFunction({
      name: 'getConfig',
      data: { key: 'identityList' }
    }).then(res => {
      if (res.result && res.result.data) {
        // 如果配置中有身份列表，使用配置的
        this.setData({
          identityList: res.result.data,
          loading: false
        })
      } else {
        // 如果配置中没有，使用默认身份列表
        this.setData({
          identityList: this.getDefaultIdentityList(),
          loading: false
        })
      }
    }).catch(err => {
      console.error('获取身份列表失败', err)
      // 使用默认身份列表
      this.setData({
        identityList: this.getDefaultIdentityList(),
        loading: false
      })
    })
  },

  // 获取默认身份列表
  getDefaultIdentityList: function() {
    return [
      { id: 'father', name: '父亲', description: '家庭顶梁柱' },
      { id: 'mother', name: '母亲', description: '家庭温暖守护者' },
      { id: 'son', name: '儿子', description: '家庭小太阳' },
      { id: 'daughter', name: '女儿', description: '家庭小棉袄' },
      { id: 'grandpa', name: '爷爷', description: '家庭长辈' },
      { id: 'grandma', name: '奶奶', description: '家庭长辈' },
      { id: 'uncle', name: '叔叔', description: '家庭成员' },
      { id: 'aunt', name: '阿姨', description: '家庭成员' }
    ]
  },

  // 选择身份
  selectIdentity: function(e) {
    const identityId = e.currentTarget.dataset.id
    const identity = this.data.identityList.find(item => item.id === identityId)
    
    this.setData({
      selectedIdentity: identity
    })
  },

  // 继续下一步
  continueToNext: function() {
    if (!this.data.selectedIdentity) {
      wx.showToast({
        title: '请选择身份',
        icon: 'none'
      })
      return
    }

    const mode = this.data.mode
    console.log('当前模式:', mode)

    if (mode === 'create') {
      // 注册模式：保存身份信息，跳转到家庭设置
      const userInfo = app.globalData.userInfo
      userInfo.identity = this.data.selectedIdentity
      app.globalData.userInfo = userInfo

      // 保存到本地存储
      wx.setStorageSync('identityMode', 'create')

      // 跳转到家庭选择/创建页面
      wx.navigateTo({
        url: '/pages/family-setup/family-setup?mode=create'
      })
    } else if (mode === 'join') {
      // 加入家庭模式：更新家庭成员的身份
      this.updateMemberIdentity()
    }
  },

  // 更新家庭成员身份
  updateMemberIdentity: function() {
    const self = this
    const pendingFamilyId = this.data.pendingFamilyId
    const userInfo = this.data.userInfo

    if (!pendingFamilyId || !userInfo || !userInfo.openId) {
      wx.showToast({
        title: '家庭信息不完整',
        icon: 'none'
      })
      return
    }

    wx.showLoading({ title: '保存中...' })

    // 更新family_members表中的身份
    db.collection('family_members')
      .where({
        familyId: pendingFamilyId,
        userId: userInfo.openId,
        status: 'active'
      })
      .get()
      .then(res => {
        if (res.data.length === 0) {
          throw new Error('未找到家庭成员信息')
        }

        const memberId = res.data[0]._id
        const identityValue = this.data.selectedIdentity.name || this.data.selectedIdentity.id

        console.log('更新成员信息 - memberId:', memberId)
        console.log('更新成员信息 - userInfo:', userInfo)
        console.log('更新成员信息 - identityValue:', identityValue)

        // 更新身份信息，同时更新昵称和头像（如果为空）
        return db.collection('family_members').doc(memberId).update({
          data: {
            identity: identityValue,
            // 如果 family_members 表中没有昵称或头像，则更新为当前用户的值
            nickname: userInfo.nickname,
            avatar: userInfo.avatar || ''
          }
        })
      })
      .then(() => {
        console.log('身份和用户信息更新成功')

        // 清除临时存储
        wx.removeStorageSync('pendingFamilyId')
        wx.removeStorageSync('pendingFamilyName')
        wx.removeStorageSync('identityMode')

        // 设置当前家庭信息
        const familyInfo = {
          familyId: pendingFamilyId,
          familyName: this.data.pendingFamilyName,
          isSuperAdmin: false,
          role: 'member',
          permissions: ['order']
        }
        app.setFamilyInfo(familyInfo)

        wx.hideLoading()
        wx.showToast({
          title: '加入成功',
          icon: 'success'
        })

        // 跳转到点餐界面
        setTimeout(() => {
          wx.switchTab({
            url: '/pages/index/index'
          })
        }, 1500)
      })
      .catch(err => {
        console.error('更新身份失败:', err)
        wx.hideLoading()
        wx.showToast({
          title: err.message || '保存失败',
          icon: 'none'
        })
      })
  },

  // 返回登录页
  backToLogin: function() {
    wx.navigateBack()
  }
})
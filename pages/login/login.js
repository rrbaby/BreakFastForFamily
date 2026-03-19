// pages/login/login.js
const app = getApp()
const db = wx.cloud.database()
const avatarHelper = require('../../utils/avatarHelper.js')

Page({
  data: {
    userInfo: {
      avatarUrl: '',
      nickName: ''
    },
    openId: null,
    loading: true,
    hasChooseAvatar: false, // 是否已选择头像
    hasInputNickname: false, // 是否已输入昵称
    uploadingAvatar: false, // 是否正在上传头像
    cloudAvatarUrl: '' // 云存储头像URL
  },

  onLoad: function() {
    // 首先检查是否已经完成登录流程
    const userInfo = app.getUserInfo()
    const familyInfo = app.getFamilyInfo()

    console.log('login onLoad - userInfo:', userInfo)
    console.log('login onLoad - familyInfo:', familyInfo)

    if (userInfo && familyInfo) {
      // 如果已经完成登录流程，直接跳转到主页
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' })
      }, 100)
      return
    }

    // 获取OpenId并检查用户是否已注册
    this.checkUserRegistration()
  },

  // 检查用户是否已注册
  checkUserRegistration: function() {
    const self = this
    wx.showLoading({ title: '加载中...' })

    // 获取OpenId
    app.getUserOpenId(openId => {
      if (!openId) {
        wx.hideLoading()
        wx.showToast({
          title: '获取用户信息失败',
          icon: 'none'
        })
        return
      }

      self.setData({ openId })

      console.log('检查用户注册状态, openId:', openId)

      // 检查用户是否已在users表中存在
      db.collection('users').where({
        openId: openId
      }).get().then(res => {
        console.log('用户查询结果:', res.data)

        if (res.data.length > 0) {
          // 用户已存在，直接使用数据库中的信息完成登录
          const existingUser = res.data[0]
          console.log('用户已存在，直接登录:', existingUser)

          // 更新最后访问时间
          db.collection('users').doc(existingUser._id).update({
            data: {
              lastVisit: new Date()
            }
          }).catch(err => {
            console.error('更新最后访问时间失败:', err)
          })

          // 保存用户信息到全局
          const userInfo = {
            openId: existingUser.openId,
            nickname: existingUser.nickname || '微信用户',
            avatar: existingUser.avatar || ''
          }

          app.setUserInfo(userInfo)

          wx.hideLoading()

          // 跳转到家庭选择页面（会自动检查并进入点餐界面）
          wx.redirectTo({
            url: '/pages/family-select/family-select'
          })
        } else {
          // 用户不存在，显示注册界面
          console.log('用户不存在，需要注册')
          wx.hideLoading()
          self.setData({
            loading: false
          })
        }
      }).catch(err => {
        console.error('检查用户注册状态失败:', err)
        wx.hideLoading()
        // 出错时也显示注册界面
        self.setData({
          loading: false
        })
      })
    })
  },

  loadUserInfo: function() {
    // 初始化用户信息
    this.setData({
      userInfo: {
        avatarUrl: '',
        nickName: ''
      }
    })
    this.getOpenId()
  },

  // 微信头像选择组件回调
  onChooseAvatar: function(e) {
    const avatarUrl = e.detail.avatarUrl
    console.log('选择头像:', avatarUrl)

    this.setData({
      'userInfo.avatarUrl': avatarUrl,
      hasChooseAvatar: true
    })

    // 显示选择成功提示
    wx.showToast({
      title: '头像已选择',
      icon: 'success',
      duration: 1500
    })
  },

  // 下载微信头像并上传到云存储（已废弃，请使用avatarHelper工具类）
  downloadAndUploadAvatar: function(avatarUrl) {
    console.warn('downloadAndUploadAvatar 已废弃，请使用 avatarHelper.handleAvatar')
  },

  // 上传到云存储（已废弃，请使用avatarHelper工具类）
  uploadToCloudStorage: function(tempFilePath) {
    console.warn('uploadToCloudStorage 已废弃，请使用 avatarHelper.handleAvatar')
  },

  // 昵称输入（用于 type="nickname" 的原生 input）
  onNicknameInput: function(e) {
    const value = e.detail.value
    this.setData({
      'userInfo.nickName': value,
      hasInputNickname: value.length > 0
    })
  },

  // 昵称输入框失去焦点
  onNicknameBlur: function(e) {
    const value = e.detail.value.trim()

    if (value.length > 0 && value.length < 2) {
      wx.showToast({
        title: '昵称至少需要2个字符',
        icon: 'none',
        duration: 2000
      })
    }
  },

  // 昵称输入（用于 TDesign t-input）
  onNicknameInputTDesign: function(e) {
    const value = e.detail.value
    this.setData({
      'userInfo.nickName': value,
      hasInputNickname: value.length > 0
    })
  },

  // 确认登录
  onConfirmLogin: async function() {
    // 检查昵称是否已输入
    if (!this.data.hasInputNickname || !this.data.userInfo.nickName) {
      wx.showToast({
        title: '请先设置昵称',
        icon: 'none',
        duration: 2000
      })
      return
    }

    // 检查昵称长度
    const nickname = this.data.userInfo.nickName.trim()
    if (nickname.length < 2) {
      wx.showToast({
        title: '昵称至少需要2个字符',
        icon: 'none',
        duration: 2000
      })
      return
    }

    if (nickname.length > 20) {
      wx.showToast({
        title: '昵称不能超过20个字符',
        icon: 'none',
        duration: 2000
      })
      return
    }

    wx.showLoading({
      title: '登录中...',
      mask: true
    })

    try {
      // 1. 先获取OpenID
      const openId = await this.getOpenIdPromise()
      this.setData({ openId })

      console.log('获取OpenID成功:', openId)

      // 2. 如果选择了头像，使用工具类智能处理
      if (this.data.hasChooseAvatar && this.data.userInfo.avatarUrl) {
        console.log('开始处理头像...')

        // 使用工具类智能处理头像
        const avatarUrl = await avatarHelper.handleAvatar(
          this.data.userInfo.avatarUrl,
          this.data.openId
        )

        console.log('头像处理完成，结果:', avatarUrl)

        // 保存结果
        if (avatarUrl) {
          // 如果有返回值，说明成功上传或使用了微信URL
          this.setData({
            cloudAvatarUrl: avatarUrl
          })
          console.log('头像URL已保存:', avatarUrl)
        } else {
          // 使用默认头像
          this.setData({
            cloudAvatarUrl: ''
          })
          console.log('使用默认头像')
        }
      }

      // 3. 完成登录
      this.completeLogin()
    } catch (err) {
      console.error('登录失败:', err)
      wx.hideLoading()
      wx.showToast({
        title: err.message || '登录失败',
        icon: 'none'
      })
    }
  },

  // 获取OpenID的Promise版本
  getOpenIdPromise: function() {
    return new Promise((resolve, reject) => {
      app.getUserOpenId(openId => {
        if (openId) {
          resolve(openId)
        } else {
          reject(new Error('获取OpenID失败'))
        }
      })
    })
  },

  // 下载并上传头像的Promise版本（已废弃，请使用avatarHelper工具类）
  downloadAndUploadAvatarPromise: function(avatarUrl) {
    console.warn('downloadAndUploadAvatarPromise 已废弃，请使用 avatarHelper.handleAvatar')
    return Promise.resolve('')
  },

  // 上传到云存储的Promise版本（已废弃，请使用avatarHelper工具类）
  uploadToCloudStoragePromise: function(tempFilePath) {
    console.warn('uploadToCloudStoragePromise 已废弃，请使用 avatarHelper.handleAvatar')
    return Promise.resolve('')
  },

  // 上传头像到云存储（已废弃，现在直接使用微信头像URL）
  uploadAvatar: function(filePath) {
    // 不再使用云存储，直接使用微信提供的头像URL
    console.log('头像URL:', filePath)
  },

  getOpenId: function() {
    app.getUserOpenId(openId => {
      this.setData({ openId }, () => {
        // 直接跳转到身份选择页面，不再需要loadMembers和checkAdmin
        this.completeLogin()
      })
    })
  },

  // 完成微信授权后，跳转到身份选择页面
  completeLogin: function() {
    if (!this.data.openId) return

    // 隐藏加载状态
    wx.hideLoading()

    // 保存用户基本信息到全局
    // 头像优先级：云存储URL > 默认头像（不使用微信头像URL，避免临时URL问题）
    let avatarUrl = ''

    if (this.data.cloudAvatarUrl) {
      // 使用云存储的头像URL（最佳方案）
      avatarUrl = this.data.cloudAvatarUrl
      console.log('使用云存储头像:', avatarUrl)
    } else {
      // 使用默认头像（不使用微信头像URL，避免临时URL问题）
      avatarUrl = ''
      console.log('使用默认头像')
    }

    const userInfo = {
      openId: this.data.openId,
      nickname: this.data.userInfo.nickName || '微信用户',
      avatar: avatarUrl
    }

    console.log('completeLogin - userInfo:', userInfo)

    app.setUserInfo(userInfo)

    // 保存用户信息到数据库
    this.saveUserToDatabase(userInfo)

    // 跳转到身份选择页面
    wx.navigateTo({
      url: '/pages/identity-select/identity-select'
    })
  },

  // 微信授权登录 - 主要登录入口（已废弃，保留用于兼容）
  onGetUserInfo: function(e) {
    console.warn('onGetUserInfo 已废弃，请使用新的登录流程')
    if (e.detail.userInfo) {
      // 用户同意授权
      const userInfo = e.detail.userInfo
      this.setData({
        'userInfo.avatarUrl': userInfo.avatarUrl,
        'userInfo.nickName': userInfo.nickName,
        hasChooseAvatar: true // 标记为已选择头像
      })

      // 显示加载状态
      wx.showLoading({
        title: '登录中...',
        mask: true
      })

      // 直接使用微信头像URL，获取OpenID
      this.getOpenId()
    } else {
      // 用户拒绝授权
      wx.showToast({
        title: '请授权用户信息以继续使用',
        icon: 'none'
      })
    }
  },

  // 获取手机号授权（可选）
  onGetPhoneNumber: function(e) {
    if (e.detail.errMsg === 'getPhoneNumber:ok') {
      // 用户同意获取手机号
      console.log('获取手机号成功', e.detail)
      // 这里可以处理手机号信息，但不影响主要登录流程
    } else {
      // 用户拒绝获取手机号
      console.log('用户拒绝获取手机号')
    }
  },

  // 跳过授权，直接使用默认信息
  skipAuth: function() {
    wx.showModal({
      title: '提示',
      content: '跳过将使用默认昵称"微信用户"，是否继续？',
      success: (res) => {
        if (res.confirm) {
          // 设置默认昵称
          this.setData({
            'userInfo.nickName': '微信用户',
            hasInputNickname: true
          })

          wx.showLoading({
            title: '登录中...',
            mask: true
          })
          // 使用默认信息获取OpenID
          this.getOpenId()
        }
      }
    })
  },

  // 保存用户信息到数据库
  saveUserToDatabase: function(userInfo) {
    const db = wx.cloud.database()
    const now = new Date()

    // 检查用户是否已存在
    db.collection('users').where({
      openId: userInfo.openId
    }).get().then(res => {
      if (res.data.length > 0) {
        // 用户已存在，更新用户信息
        const existingUser = res.data[0]
        db.collection('users').doc(existingUser._id).update({
          data: {
            nickname: userInfo.nickname,
            avatar: userInfo.avatar || existingUser.avatar, // 如果没有新头像，保留旧头像
            lastVisit: now
          }
        }).then(() => {
          console.log('用户信息更新成功')
        }).catch(err => {
          console.error('更新用户信息失败:', err)
        })
      } else {
        // 用户不存在，创建新用户
        db.collection('users').add({
          data: {
            openId: userInfo.openId,
            nickname: userInfo.nickname,
            avatar: userInfo.avatar || '', // 头像可能为空
            firstVisit: now,
            lastVisit: now,
            createTime: now,
            updateTime: now
          }
        }).then(() => {
          console.log('用户信息保存成功')
        }).catch(err => {
          console.error('保存用户信息失败:', err)
        })
      }
    }).catch(err => {
      console.error('查询用户信息失败:', err)
    })
  }
})

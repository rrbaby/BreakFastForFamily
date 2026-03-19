// pages/family-setup/family-setup.js
const app = getApp()
const db = wx.cloud.database()

Page({
  data: {
    currentStep: 1, // 1: 选择方式, 2: 创建家庭, 3: 加入家庭
    familyName: '',
    inviteCode: '',
    userInfo: null,
    loading: false
  },

  onLoad: function(options) {
    const userInfo = app.getUserInfo()
    console.log('family-setup onLoad - userInfo:', userInfo)
    console.log('family-setup onLoad - options:', options)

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

    // 根据mode参数直接跳转到对应步骤
    if (options.mode === 'create') {
      this.setData({ currentStep: 2 })
    } else if (options.mode === 'join') {
      this.setData({ currentStep: 3 })
    }
  },

  // 选择创建家庭
  chooseCreateFamily: function() {
    this.setData({
      currentStep: 2
    })
  },

  // 选择加入家庭
  chooseJoinFamily: function() {
    this.setData({
      currentStep: 3
    })
  },

  // 输入家庭名称
  onFamilyNameInput: function(e) {
    this.setData({
      familyName: e.detail.value
    })
  },

  // 输入邀请码
  onInviteCodeInput: function(e) {
    this.setData({
      inviteCode: e.detail.value
    })
  },

  // 创建家庭
  createFamily: function() {
    if (!this.data.familyName.trim()) {
      wx.showToast({
        title: '请输入家庭名称',
        icon: 'none'
      })
      return
    }

    this.setData({ loading: true })

    console.log('创建家庭 - userInfo:', this.data.userInfo)
    console.log('创建家庭 - openId:', this.data.userInfo?.openId)

    if (!this.data.userInfo || !this.data.userInfo.openId) {
      wx.showModal({
        title: '错误',
        content: '用户信息不完整，请重新登录',
        showCancel: false
      })
      this.setData({ loading: false })
      return
    }

    // 检查用户是否已经创建过家庭
    const queryCondition = {
      creatorId: this.data.userInfo.openId,
      status: 'active'
    }
    console.log('查询条件:', queryCondition)

    db.collection('families').where(queryCondition).get().then(res => {
      console.log('查询已创建的家庭 - 数量:', res.data.length)
      console.log('查询已创建的家庭 - 详细数据:', res.data)

      if (res.data.length > 0) {
        console.log('找到已有家庭，阻止创建新家庭')
        // 用户已经创建过家庭，直接提示并询问是否进入
        const existingFamily = res.data[0]

        return new Promise((resolve, reject) => {
          wx.showModal({
            title: '提示',
            content: `您已经创建了家庭"${existingFamily.name}"，是否进入该家庭？`,
            confirmText: '进入家庭',
            cancelText: '取消',
            success: (modalRes) => {
              if (modalRes.confirm) {
                // 设置家庭信息并进入
                const familyInfo = {
                  familyId: existingFamily._id,
                  familyName: existingFamily.name,
                  isSuperAdmin: true,
                  role: 'super_admin',
                  permissions: ['order', 'menu', 'order_manage', 'member_manage', 'statistics']
                }
                app.setFamilyInfo(familyInfo)

                wx.switchTab({ url: '/pages/index/index' })
              } else {
                this.setData({ loading: false })
              }
              reject({ message: '已取消操作', isUserCancel: true })
            }
          })
        })
      }

      // 用户没有创建过家庭，创建新家庭
      const familyId = this.generateFamilyId()
      const inviteCode = this.generateInviteCode()

      console.log('创建新家庭 - familyId:', familyId)

      return db.collection('families').add({
        data: {
          _id: familyId,
          name: this.data.familyName.trim(),
          inviteCode: inviteCode,
          creatorId: this.data.userInfo.openId,
          createdAt: db.serverDate(),
          memberCount: 1,
          status: 'active'
        }
      }).then(res => {
        console.log('创建家庭成功:', res)
        return this.joinFamilyAsAdmin(familyId).then(() => ({
          familyId,
          familyName: this.data.familyName.trim()
        }))
      })
    }).then(({ familyId, familyName }) => {
      console.log('设置家庭信息:', { familyId, familyName })

      // 设置全局家庭信息（超级管理员）
      this.setFamilyInfo(familyId, familyName, true, 'super_admin')

      wx.showToast({
        title: '创建成功',
        icon: 'success'
      })

      // 跳转到主页
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' })
      }, 1500)
    }).catch(err => {
      console.error('创建家庭失败', err)
      console.error('错误详情:', {
        message: err.message,
        errCode: err.errCode,
        errMsg: err.errMsg,
        result: err.result,
        isUserCancel: err.isUserCancel
      })

      // 如果是用户取消操作，不显示错误
      if (err.isUserCancel || err.message === '已取消操作') {
        this.setData({ loading: false })
        return
      }

      // 检查是否是 creatorId 重复错误
      if (err.errMsg && err.errMsg.includes('duplicate key error') && err.errMsg.includes('creatorId')) {
        console.log('检测到 creatorId 重复，查找已有家庭')

        // 查找该用户创建的所有家庭（不限制 status）
        db.collection('families').where({
          creatorId: this.data.userInfo.openId
        }).get().then(res => {
          console.log('查找到的家庭:', res.data)

          if (res.data.length > 0) {
            const existingFamily = res.data[0]

            wx.showModal({
              title: '提示',
              content: `您已经创建了家庭"${existingFamily.name}"，是否进入该家庭？`,
              confirmText: '进入家庭',
              cancelText: '取消',
              success: (modalRes) => {
                if (modalRes.confirm) {
                  // 设置家庭信息并进入
                  const familyInfo = {
                    familyId: existingFamily._id,
                    familyName: existingFamily.name,
                    isSuperAdmin: true,
                    role: 'super_admin',
                    permissions: ['order', 'menu', 'order_manage', 'member_manage', 'statistics']
                  }
                  app.setFamilyInfo(familyInfo)

                  wx.switchTab({ url: '/pages/index/index' })
                } else {
                  this.setData({ loading: false })
                }
              }
            })
          } else {
            // 没有找到家庭，显示错误
            this.showError(err)
          }
        }).catch(queryErr => {
          console.error('查询家庭失败:', queryErr)
          this.showError(err)
        })
      } else {
        // 其他错误
        this.showError(err)
      }
    })
  },

  // 显示错误信息
  showError: function(err) {
    console.error('创建家庭失败', err)
    console.error('错误详情:', {
      message: err.message,
      errCode: err.errCode,
      errMsg: err.errMsg,
      result: err.result
    })
    wx.showModal({
      title: '操作失败',
      content: err.message || '未知错误，请查看控制台',
      showCancel: false
    })
    this.setData({ loading: false })
  },

  // 使用已有家庭
  useExistingFamily: function(family) {
    console.log('使用已有家庭:', family)

    // 检查用户是否已经是该家庭成员
    return db.collection('family_members').where({
      familyId: family._id,
      userId: this.data.userInfo.openId
    }).get().then(res => {
      if (res.data.length > 0) {
        console.log('用户已经是家庭成员')
        return {
          familyId: family._id,
          familyName: family.name
        }
      }

      // 不是成员，添加为管理员
      return db.collection('family_members').add({
        data: {
          familyId: family._id,
          userId: this.data.userInfo.openId,
          identity: this.data.userInfo.identity || '创建者',
          nickname: this.data.userInfo.nickname || '微信用户',
          avatar: this.data.userInfo.avatar || '',
          role: 'super_admin',
          permissions: ['order', 'menu', 'order_manage', 'member_manage', 'statistics'],
          joinTime: db.serverDate(),
          status: 'active'
        }
      }).then(() => ({
        familyId: family._id,
        familyName: family.name
      }))
    })
  },

  // 加入家庭
  joinFamily: function() {
    if (!this.data.inviteCode.trim()) {
      wx.showToast({
        title: '请输入邀请码',
        icon: 'none'
      })
      return
    }

    this.setData({ loading: true })

    // 根据邀请码查找家庭
    db.collection('families').where({
      inviteCode: this.data.inviteCode.trim(),
      status: 'active'
    }).get().then(res => {
      if (res.data.length === 0) {
        throw new Error('邀请码无效')
      }

      const family = res.data[0]
      
      // 检查用户是否已经是该家庭成员
      return this.checkIfMemberExists(family._id).then(exists => {
        if (exists) {
          throw new Error('您已经是该家庭成员')
        }
        return family
      })
    }).then(family => {
      // 加入家庭
      return this.joinFamilyAsMember(family._id)
    }).then(familyId => {
      // 获取家庭信息
      return db.collection('families').doc(familyId).get().then(res => {
        return { familyId, familyName: res.data.name }
      })
    }).then(({ familyId, familyName }) => {
      // 设置全局家庭信息（普通成员）
      this.setFamilyInfo(familyId, familyName, false, 'member')
      
      wx.showToast({
        title: '加入成功',
        icon: 'success'
      })
      
      // 跳转到主页
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' })
      }, 1500)
    }).catch(err => {
      console.error('加入家庭失败', err)
      wx.showToast({
        title: err.message || '加入失败',
        icon: 'none'
      })
      this.setData({ loading: false })
    })
  },

  // 检查用户是否已经是该家庭成员
  checkIfMemberExists: function(familyId) {
    return db.collection('family_members').where({
      familyId: familyId,
      userId: this.data.userInfo.openId
    }).get().then(res => {
      return res.data.length > 0
    })
  },

  // 以超级管理员身份加入家庭
  joinFamilyAsAdmin: function(familyId) {
    console.log('加入家庭为管理员 - userInfo:', this.data.userInfo)
    console.log('加入家庭为管理员 - avatar:', this.data.userInfo.avatar)

    // 处理 identity：可能是对象也可能是字符串
    var identityValue = '创建者'
    if (this.data.userInfo.identity) {
      if (typeof this.data.userInfo.identity === 'string') {
        identityValue = this.data.userInfo.identity
      } else if (this.data.userInfo.identity.name) {
        identityValue = this.data.userInfo.identity.name
      }
    }

    // 处理 nickname
    var nicknameValue = this.data.userInfo.nickname || '微信用户'

    console.log('保存到数据库的 identity:', identityValue)
    console.log('保存到数据库的 nickname:', nicknameValue)

    // 先检查是否已经是家庭成员
    return db.collection('family_members').where({
      familyId: familyId,
      userId: this.data.userInfo.openId
    }).get().then(res => {
      if (res.data.length > 0) {
        console.log('用户已经是家庭成员，跳过添加:', res.data[0])
        return res.data[0]._id // 返回已有的成员ID
      }

      // 不存在，则添加新成员
      return db.collection('family_members').add({
        data: {
          familyId: familyId,
          userId: this.data.userInfo.openId,
          identity: identityValue,
          nickname: nicknameValue,
          avatar: this.data.userInfo.avatar || '',
          role: 'super_admin',
          permissions: ['order', 'menu', 'order_manage', 'member_manage', 'statistics'],
          joinTime: db.serverDate(),
          status: 'active'
        }
      }).then(res => {
        console.log('添加家庭成员成功:', res)
        return res._id
      })
    })
  },

  // 以普通成员身份加入家庭
  joinFamilyAsMember: function(familyId, familyName) {
    console.log('加入家庭为成员 - userInfo:', this.data.userInfo)
    console.log('加入家庭为成员 - avatar:', this.data.userInfo.avatar)

    // 处理 nickname
    var nicknameValue = this.data.userInfo.nickname || '微信用户'

    console.log('保存到数据库的 nickname:', nicknameValue)

    return db.collection('family_members').add({
      data: {
        familyId: familyId,
        userId: this.data.userInfo.openId,
        identity: '', // 先不设置身份，等用户选择后再更新
        nickname: nicknameValue,
        avatar: this.data.userInfo.avatar || '',
        role: 'member',
        permissions: ['order'], // 默认只有点餐权限
        joinTime: db.serverDate(),
        status: 'active'
      }
    }).then(res => {
      console.log('添加家庭成员成功:', res)
      // 更新家庭成员数量
      return db.collection('families').doc(familyId).update({
        data: {
          memberCount: db.command.inc(1)
        }
      }).then(() => {
        return { familyId, familyName }
      })
    })
  },

  // 设置全局家庭信息
  setFamilyInfo: function(familyId, familyName, isSuperAdmin, role) {
    const familyInfo = {
      familyId: familyId,
      familyName: familyName,
      isSuperAdmin: isSuperAdmin,
      role: role,
      permissions: isSuperAdmin ? ['order', 'menu', 'order_manage', 'member_manage', 'statistics'] : ['order']
    }

    // 设置当前激活的家庭（兼容旧版，同时添加到家庭列表）
    app.setFamilyInfo(familyInfo)
  },

  // 生成家庭ID
  generateFamilyId: function() {
    return 'family_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)
  },

  // 生成8位数字邀请码
  generateInviteCode: function() {
    let code = ''
    for (let i = 0; i < 8; i++) {
      code += Math.floor(Math.random() * 10)
    }
    return code
  },

  // 返回上一步
  goBack: function() {
    if (this.data.currentStep > 1) {
      this.setData({
        currentStep: 1,
        familyName: '',
        inviteCode: ''
      })
    } else {
      wx.navigateBack()
    }
  },

  // 解散家庭（仅超级管理员可用）
  disbandFamily: function() {
    const familyInfo = app.getFamilyInfo()
    if (!familyInfo || !familyInfo.isSuperAdmin) {
      wx.showToast({
        title: '只有家庭创建者可以解散家庭',
        icon: 'none'
      })
      return
    }

    wx.showModal({
      title: '确认解散',
      content: '解散家庭将删除所有家庭数据和成员信息，此操作不可恢复，确定要继续吗？',
      confirmColor: '#ff4757',
      success: (res) => {
        if (res.confirm) {
          this.confirmDisbandFamily()
        }
      }
    })
  },

  // 确认解散家庭
  confirmDisbandFamily: function() {
    const familyInfo = app.getFamilyInfo()
    if (!familyInfo) return

    wx.showLoading({
      title: '解散中...',
      mask: true
    })

    // 调用云函数解散家庭
    wx.cloud.callFunction({
      name: 'familyManage',
      data: {
        action: 'disband_family',
        familyId: familyInfo.familyId
      }
    }).then(res => {
      wx.hideLoading()

      if (res.result.success) {
        wx.showToast({
          title: '家庭解散成功',
          icon: 'success'
        })

        // 从用户家庭列表中移除该家庭
        const userFamilies = app.getUserFamilies()
        const updatedFamilies = userFamilies.filter(f => f.familyId !== familyInfo.familyId)
        app.setUserFamilies(updatedFamilies)

        // 清除当前家庭ID
        app.setCurrentFamilyId(null)

        // 如果没有其他家庭，跳转到家庭选择页；否则返回家庭选择页
        if (updatedFamilies.length === 0) {
          setTimeout(() => {
            wx.reLaunch({
              url: '/pages/family-setup/family-setup'
            })
          }, 1500)
        } else {
          // 设置第一个家庭为当前家庭
          app.setCurrentFamilyId(updatedFamilies[0].familyId)
          setTimeout(() => {
            wx.switchTab({
              url: '/pages/index/index'
            })
          }, 1500)
        }
      } else {
        wx.showToast({
          title: res.result.message || '解散失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      wx.hideLoading()
      console.error('解散家庭失败:', err)
      wx.showToast({
        title: '解散失败',
        icon: 'none'
      })
    })
  }
})
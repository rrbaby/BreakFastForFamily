// pages/family-select/family-select.js
const app = getApp()
const db = wx.cloud.database()

Page({
  data: {
    families: [],
    currentFamilyId: null,
    loading: true
  },

  onLoad: function(options) {
    this.loadUserFamilies()
    this.checkApprovedApplications()
  },

  // 检查是否有通过审核的申请，如果有则自动加入家庭
  checkApprovedApplications: function() {
    const userInfo = app.getUserInfo()
    if (!userInfo || !userInfo.openId) {
      return
    }

    console.log('检查通过审核的申请...')

    // 查询所有已通过的申请
    db.collection('family_applications').where({
      applicantOpenId: userInfo.openId,
      status: 'approved'
    }).get().then(res => {
      console.log('通过审核的申请:', res.data)

      if (res.data.length > 0) {
        // 找到已通过的申请，处理加入家庭
        res.data.forEach(application => {
          // 检查是否已经在家庭中
          db.collection('family_members').where({
            familyId: application.familyId,
            userId: userInfo.openId,
            status: 'active'
          }).get().then(memberRes => {
            if (memberRes.data.length === 0) {
              // 还没有加入，需要添加成员
              console.log('添加成员到家庭:', application.familyId)
              db.collection('family_members').add({
                data: {
                  familyId: application.familyId,
                  userId: userInfo.openId,
                  nickname: application.applicantNickname,
                  identity: application.identity,
                  role: 'member',
                  status: 'active',
                  permissions: [],
                  joinTime: application.processTime || new Date(),
                  createTime: new Date()
                }
              }).then(() => {
                console.log('自动加入家庭成功')

                // 更新申请状态，标记为已处理
                db.collection('family_applications').doc(application._id).update({
                  data: {
                    processed: true,
                    processTime: new Date()
                  }
                })

                // 显示加入成功提示
                wx.showToast({
                  title: '欢迎加入家庭！',
                  icon: 'success',
                  duration: 2000
                })

                // 刷新家庭列表
                this.loadUserFamilies()
              }).catch(err => {
                console.error('自动加入家庭失败:', err)
              })
            } else {
              // 已经在家庭中，只需要更新申请状态
              db.collection('family_applications').doc(application._id).update({
                data: {
                  processed: true,
                  processTime: new Date()
                }
              })
            }
          })
        })
      }
    }).catch(err => {
      console.error('检查通过申请失败:', err)
    })
  },

  // 加载用户所属的家庭列表
  loadUserFamilies: function() {
    const userInfo = app.getUserInfo()
    if (!userInfo) {
      wx.reLaunch({
        url: '/pages/login/login'
      })
      return
    }

    this.setData({ loading: true })

    // 查询用户所属的所有家庭
    db.collection('family_members').where({
      userId: userInfo.openId,
      status: 'active'
    }).get().then(res => {
      console.log('用户家庭列表:', res.data)

      if (res.data.length === 0) {
        // 用户没有家庭，显示提示让用户选择
        this.showFamilyOptions()
        return
      }

      // 获取每个家庭的详细信息
      const familyIds = res.data.map(member => member.familyId)
      const familyPromises = familyIds.map(familyId => {
        return db.collection('families').doc(familyId).get()
      })

      Promise.all(familyPromises).then(familyResults => {
        const families = familyResults.map(result => ({
          familyId: result.data._id,
          familyName: result.data.name,
          inviteCode: result.data.inviteCode,
          memberCount: result.data.memberCount,
          role: res.data.find(m => m.familyId === result.data._id).role,
          permissions: res.data.find(m => m.familyId === result.data._id).permissions
        }))

        // 更新全局用户家庭列表
        app.setUserFamilies(families)

        // 获取当前激活的家庭ID
        const currentFamilyId = app.getCurrentFamilyId()

        // 如果没有激活家庭或激活家庭不在列表中，默认选择第一个
        let activatedFamilyId = currentFamilyId
        if (!activatedFamilyId || !families.find(f => f.familyId === activatedFamilyId)) {
          activatedFamilyId = families[0].familyId
          app.setCurrentFamilyId(activatedFamilyId)
        }

        this.setData({
          families: families,
          currentFamilyId: activatedFamilyId,
          loading: false
        })

        // 如果是从登录流程跳转过来的，自动跳转到首页
        if (!currentFamilyId) {
          setTimeout(() => {
            wx.switchTab({
              url: '/pages/index/index'
            })
          }, 500)
        }
      }).catch(err => {
        console.error('获取家庭详情失败', err)
        wx.showToast({
          title: '加载家庭列表失败',
          icon: 'none'
        })
        this.setData({ loading: false })
      })
    }).catch(err => {
      console.error('获取用户家庭失败', err)
      wx.showToast({
        title: '加载家庭列表失败',
        icon: 'none'
      })
      this.setData({ loading: false })
    })
  },

  // 显示家庭选项（创建或加入）
  showFamilyOptions: function() {
    this.setData({ loading: false })

    wx.showModal({
      title: '欢迎使用',
      content: '您还没有加入任何家庭，请选择：',
      confirmText: '创建家庭',
      cancelText: '加入家庭',
      success: (res) => {
        if (res.confirm) {
          // 创建家庭
          wx.navigateTo({
            url: '/pages/family-setup/family-setup?mode=create'
          })
        } else if (res.cancel) {
          // 加入家庭（通过邀请码）
          wx.navigateTo({
            url: '/pages/family-setup/family-setup?mode=join'
          })
        }
      }
    })
  },

  // 选择家庭
  selectFamily: function(e) {
    const familyId = e.currentTarget.dataset.familyId
    const family = this.data.families.find(f => f.familyId === familyId)

    if (family) {
      // 设置当前激活的家庭
      app.setCurrentFamilyId(familyId)

      this.setData({
        currentFamilyId: familyId
      })

      wx.showToast({
        title: '已切换家庭',
        icon: 'success'
      })

      // 跳转到首页
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/index/index'
        })
      }, 500)
    }
  },

  // 创建新家庭
  createNewFamily: function() {
    wx.navigateTo({
      url: '/pages/family-setup/family-setup'
    })
  },

  // 下拉刷新
  onPullDownRefresh: function() {
    this.loadUserFamilies().then(() => {
      wx.stopPullDownRefresh()
    })
  }
})

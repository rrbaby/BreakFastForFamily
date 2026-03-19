// pages/admin/member-manage/member-manage.js
var app = getApp()
var db = wx.cloud.database()
var common = require('../../../utils/common.js')

Page({
  data: {
    members: [],
    isAdmin: false,
    isSuperAdmin: false,
    loading: false,
    familyInfo: null,
    userPermissions: [], // 用户权限数组
    permissions: { // 权限布尔值对象
      member_manage: false
    },
    pendingCount: 0, // 待处理申请数量
    familyInviteCode: '' // 家庭邀请码
  },

  onLoad: function () {
    console.log('成员管理页面加载')
    var familyInfo = app.getFamilyInfo()
    console.log('获取到的家庭信息:', familyInfo)

    // 先设置默认值
    this.setData({
      familyInfo: familyInfo,
      isAdmin: false
    })

    this.checkAdmin()
  },

  onShow: function() {
    console.log('成员管理页面显示')
    console.log('当前用户信息:', app.getUserInfo())
    console.log('当前家庭信息:', app.getFamilyInfo())

    var isAdmin = this.data.isAdmin
    var userPermissions = this.data.userPermissions || []

    if (isAdmin === true && userPermissions.length > 0) {
      this.loadMembers()
      this.loadPendingCount()
    } else if (isAdmin === false) {
      console.log('当前用户不是管理员或没有权限')
    } else {
      // 如果是 undefined 或权限数组为空，重新检查权限
      console.log('权限状态未知，重新检查')
      this.checkAdmin()
    }
  },

  onPullDownRefresh: function() {
    this.loadMembers().then(function() {
      wx.stopPullDownRefresh()
    })
  },

  checkAdmin: function() {
    var self = this
    var familyInfo = this.data.familyInfo || app.getFamilyInfo()
    console.log('checkAdmin - 家庭信息:', familyInfo)

    var userInfo = app.getUserInfo()
    if (!userInfo || !userInfo.openId) {
      console.error('checkAdmin - 用户信息不存在')
      this.setData({ isAdmin: false, isSuperAdmin: false, userPermissions: [] })
      return
    }

    var familyId = familyInfo && familyInfo.familyId
    if (!familyId) {
      console.error('checkAdmin - 家庭ID不存在')
      this.setData({ isAdmin: false, isSuperAdmin: false, userPermissions: [] })
      return
    }

    // 从数据库查询用户的角色和权限
    db.collection('family_members').where({
      familyId: familyId,
      userId: userInfo.openId,
      status: 'active'
    }).get().then(function(res) {
      console.log('checkAdmin - 查询结果:', res.data)

      if (res.data.length > 0) {
        var member = res.data[0]
        var role = member.role || 'member'
        var isSuperAdmin = role === 'super_admin'
        var permissions = member.permissions || []

        console.log('checkAdmin - 数据库中的角色:', role)
        console.log('checkAdmin - 是否为超级管理员:', isSuperAdmin)
        console.log('checkAdmin - 用户权限数组:', permissions)

        // 超级管理员拥有所有权限
        if (isSuperAdmin && permissions.length === 0) {
          permissions = ['menu', 'order', 'order_manage', 'member_manage', 'statistics']
          console.log('checkAdmin - 超级管理员，使用完整权限:', permissions)
        }

        // 更新本地存储
        if (familyInfo) {
          familyInfo.isSuperAdmin = isSuperAdmin
          familyInfo.role = role
          familyInfo.permissions = permissions
          app.setFamilyInfo(familyInfo)
          console.log('checkAdmin - 已更新本地存储')
        }

        self.setData({
          isAdmin: permissions.length > 0,
          isSuperAdmin: isSuperAdmin,
          familyInfo: familyInfo,
          userPermissions: permissions,
          // 设置各个权限的布尔值，方便WXML使用
          permissions: {
            member_manage: permissions.indexOf('member_manage') !== -1
          }
        }, function() {
          if (permissions.length > 0) {
            self.loadMembers()
          }
        })
      } else {
        console.log('checkAdmin - 用户不在该家庭中')
        self.setData({
          isAdmin: false,
          isSuperAdmin: false,
          userPermissions: [],
          permissions: {
            member_manage: false
          }
        })
      }
    }).catch(function(err) {
      console.error('checkAdmin - 查询失败:', err)
      self.setData({
        isAdmin: false,
        isSuperAdmin: false,
        userPermissions: [],
        permissions: {
          member_manage: false
        }
      })
    })
  },

  loadMembers: function() {
    var self = this
    wx.showLoading({ title: '加载中...' })

    var familyInfo = this.data.familyInfo || app.getFamilyInfo()
    if (!familyInfo || !familyInfo.familyId) {
      wx.hideLoading()
      wx.showToast({
        title: '家庭信息不完整',
        icon: 'none'
      })
      return
    }

    console.log('加载家庭成员 - familyId:', familyInfo.familyId)

    db.collection('family_members')
      .where({
        familyId: familyInfo.familyId,
        status: 'active'
      })
      .get()
      .then(function(res) {
        console.log('加载家庭成员 - 查询结果:', res.data)

        if (res.data.length === 0) {
          self.setData({ members: [] })
          wx.hideLoading()
          self.loadFamilyInviteCode()
          return
        }

        // 获取每个成员的订单数和用户信息
        var memberPromises = res.data.map(function(member) {
          console.log('查询成员信息 - userId:', member.userId)
          return Promise.all([
            // 查询订单数
            db.collection('orders')
              .where({
                familyId: familyInfo.familyId,
                userId: member.userId
              })
              .count(),
            // 查询用户信息（获取头像）
            db.collection('users')
              .where({
                openId: member.userId
              })
              .get()
          ])
        })

        Promise.all(memberPromises).then(function(results) {
          var members = res.data.map(function(member, index) {
            var orderCount = results[index][0].total
            var userInfo = results[index][1]
            console.log('成员 ' + member.userId + ' 的用户信息:', userInfo)
            
            var user = userInfo.data && userInfo.data.length > 0 ? userInfo.data[0] : {}
            console.log('family_members 头像:', member.avatar, 'users 头像:', user.avatar)

            return {
              ...member,
              orderCount: orderCount,
              joinTimeStr: common.formatTime(member.joinTime),
              // 优先使用 family_members 表中的头像和昵称
              avatar: member.avatar || user.avatar,
              nickname: member.nickname || user.nickname
            }
          })

          console.log('处理后的成员列表:', members)

          self.setData({ members: members })
          wx.hideLoading()
        }).catch(function(err) {
          console.error('处理成员数据失败', err)
          wx.hideLoading()
          common.showError('加载失败')
        })
      })
      .catch(function(err) {
        console.error('加载成员失败', err)
        wx.hideLoading()
        common.showError('加载失败')
      })

    // 加载家庭邀请码
    this.loadFamilyInviteCode()
  },

  // 加载家庭邀请码
  loadFamilyInviteCode: function() {
    var self = this
    var familyInfo = this.data.familyInfo || app.getFamilyInfo()
    if (!familyInfo || !familyInfo.familyId) {
      return
    }

    db.collection('families')
      .doc(familyInfo.familyId)
      .get()
      .then(function(res) {
        console.log('家庭信息:', res.data)
        if (res.data && res.data.inviteCode) {
          self.setData({
            familyInviteCode: res.data.inviteCode
          })
        }
      })
      .catch(function(err) {
        console.error('加载家庭邀请码失败', err)
      })
  },

  // 复制邀请码
  onCopyInviteCode: function() {
    var inviteCode = this.data.familyInviteCode
    if (!inviteCode) {
      wx.showToast({
        title: '邀请码不存在',
        icon: 'none'
      })
      return
    }

    wx.setClipboardData({
      data: inviteCode,
      success: function() {
        wx.showToast({
          title: '邀请码已复制',
          icon: 'success'
        })
      }
    })
  },

  // 分享邀请码
  onShareInviteCode: function() {
    var familyInfo = this.data.familyInfo || app.getFamilyInfo()
    var inviteCode = this.data.familyInviteCode

    if (!familyInfo || !inviteCode) {
      wx.showToast({
        title: '邀请码不存在',
        icon: 'none'
      })
      return
    }

    wx.showModal({
      title: '分享邀请码',
      content: `家庭邀请码：${inviteCode}\n\n您可以将此邀请码分享给家人，让他们通过邀请码加入家庭。`,
      confirmText: '复制邀请码',
      success: function(res) {
        if (res.confirm) {
          wx.setClipboardData({
            data: inviteCode,
            success: function() {
              wx.showToast({
                title: '邀请码已复制',
                icon: 'success'
              })
            }
          })
        }
      }
    })
  },

  // 加载待处理申请数量
  loadPendingCount: function() {
    var self = this
    var familyInfo = this.data.familyInfo || app.getFamilyInfo()
    if (!familyInfo || !familyInfo.familyId) {
      return
    }

    db.collection('family_applications')
      .where({
        familyId: familyInfo.familyId,
        status: 'pending'
      })
      .count()
      .then(function(res) {
        console.log('待处理申请数量:', res.total)
        self.setData({ pendingCount: res.total })
      })
      .catch(function(err) {
        console.error('加载待处理数量失败', err)
      })
  },

  // 邀请成员
  onInviteMember: function() {
    var familyInfo = this.data.familyInfo || app.getFamilyInfo()
    if (!familyInfo || !familyInfo.familyId) {
      wx.showToast({
        title: '家庭信息不完整',
        icon: 'none'
      })
      return
    }

    // 生成邀请链接
    var invitePath = '/pages/join-family/join-family?familyId=' + familyInfo.familyId

    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    })

    wx.showModal({
      title: '邀请成员',
      content: '点击确定后，请将小程序分享给微信好友，好友点击后可申请加入家庭',
      confirmText: '去分享',
      success: function(res) {
        if (res.confirm) {
          wx.showToast({
            title: '请点击右上角分享',
            icon: 'none',
            duration: 2000
          })
        }
      }
    })

    // 设置分享内容
    this.onShareAppMessage = function() {
      return {
        title: familyInfo.familyName + ' 邀请你加入家庭早餐',
        path: invitePath,
        imageUrl: '/images/share-bg.png'
      }
    }
  },

  // 查看申请列表
  onViewApplications: function() {
    wx.navigateTo({
      url: '/pages/admin/invite-list/invite-list'
    })
  },

  // 查看成员详情
  onDetail: function(e) {
    var index = e.currentTarget.dataset.index
    var member = this.data.members[index]

    var roleText = member.role === 'super_admin' ? '超级管理员' : 
                   member.role === 'admin' ? '管理员' : '成员'

    wx.showModal({
      title: '成员详情',
      content: '昵称：' + (member.nickname || '未设置') + '\n' +
               '身份：' + (member.identity || '成员') + '\n' +
               '角色：' + roleText + '\n' +
               '加入时间：' + (member.joinTimeStr || '未知') + '\n' +
               '订单数：' + (member.orderCount || 0),
      showCancel: false
    })
  },

  // 编辑成员昵称
  onEditNickname: function(e) {
    var index = e.currentTarget.dataset.index
    var member = this.data.members[index]

    wx.showModal({
      title: '修改昵称',
      editable: true,
      placeholderText: member.nickname || '请输入昵称',
      success: function(res) {
        if (res.confirm && res.content) {
          wx.showLoading({ title: '更新中...' })

          db.collection('family_members').doc(member._id).update({
            data: { nickname: res.content.trim() }
          }).then(function() {
            wx.hideLoading()
            common.showSuccess('修改成功')
            this.loadMembers()
          }.bind(this)).catch(function(err) {
            console.error('更新失败', err)
            wx.hideLoading()
            common.showError('更新失败')
          }.bind(this))
        }
      }.bind(this)
    })
  },

  // 设置权限
  onSetPermission: function(e) {
    var index = e.currentTarget.dataset.index
    var member = this.data.members[index]

    // 不能修改超级管理员的权限
    if (member.role === 'super_admin') {
      wx.showToast({
        title: '超级管理员权限不可修改',
        icon: 'none'
      })
      return
    }

    wx.navigateTo({
      url: `/pages/admin/permission-set/permission-set?id=${member._id}`
    })
  },

  // 修改成员角色
  onChangeRole: function(e) {
    var index = e.currentTarget.dataset.index
    var member = this.data.members[index]

    var roleOptions = ['普通成员', '管理员']
    
    wx.showActionSheet({
      itemList: roleOptions,
      success: function(res) {
        if (res.tapIndex !== undefined) {
          var newRole = res.tapIndex === 1 ? 'admin' : 'member'
          wx.showLoading({ title: '更新中...' })

          db.collection('family_members').doc(member._id).update({
            data: { role: newRole }
          }).then(function() {
            wx.hideLoading()
            common.showSuccess('修改成功')
            this.loadMembers()
          }.bind(this)).catch(function(err) {
            console.error('更新失败', err)
            wx.hideLoading()
            common.showError('更新失败')
          }.bind(this))
        }
      }.bind(this)
    })
  },

  // 移除成员
  onRemove: function(e) {
    var index = e.currentTarget.dataset.index
    var member = this.data.members[index]

    // 不能移除超级管理员
    if (member.role === 'super_admin') {
      wx.showToast({
        title: '不能移除超级管理员',
        icon: 'none'
      })
      return
    }

    wx.showModal({
      title: '确认移除',
      content: '确定要移除成员"' + (member.nickname || '未设置') + '"吗？',
      success: function(res) {
        if (res.confirm) {
          wx.showLoading({ title: '移除中...' })

          db.collection('family_members').doc(member._id).update({
            data: { status: 'inactive' }
          }).then(function() {
            wx.hideLoading()
            common.showSuccess('移除成功')
            this.loadMembers()
          }.bind(this)).catch(function(err) {
            console.error('移除失败', err)
            wx.hideLoading()
            common.showError('移除失败')
          }.bind(this))
        }
      }.bind(this)
    })
  },

  // 解散家庭（仅超级管理员可用）
  disbandFamily: function() {
    var familyInfo = this.data.familyInfo

    console.log('点击解散家庭 - 家庭信息:', familyInfo)

    if (!familyInfo || (familyInfo.isSuperAdmin !== true && familyInfo.role !== 'super_admin')) {
      console.error('解散家庭 - 权限不足或家庭信息为空')
      wx.showToast({
        title: '只有家庭创建者可以解散家庭',
        icon: 'none'
      })
      return
    }

    console.log('解散家庭 - 准备解散的家庭ID:', familyInfo.familyId)

    wx.showModal({
      title: '确认解散',
      content: '解散家庭将删除所有家庭数据和成员信息，此操作不可恢复，确定要继续吗？',
      confirmColor: '#ff4757',
      success: function(res) {
        if (res.confirm) {
          this.confirmDisbandFamily()
        }
      }.bind(this)
    })
  },

  // 确认解散家庭
  confirmDisbandFamily: function() {
    var familyInfo = this.data.familyInfo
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
        familyId: familyInfo.familyId,
        userId: app.getUserInfo().openId
      }
    }).then(function(res) {
      wx.hideLoading()

      console.log('解散家庭 - 云函数返回结果:', res)

      if (res.result && res.result.success) {
        console.log('解散家庭 - 操作成功')
        wx.showToast({
          title: '家庭解散成功',
          icon: 'success'
        })

        // 清除家庭信息
        app.clearUserInfo()

        // 跳转到登录页面重新授权
        setTimeout(function() {
          wx.reLaunch({
            url: '/pages/login/login'
          })
        }, 1500)
      } else {
        console.error('解散家庭 - 云函数返回失败')
        console.error('解散家庭 - 失败原因:', res.result ? res.result.message : res.result)
        var errorMsg = res.result ? (res.result.message || res.result) : '未知错误'
        wx.showModal({
          title: '解散失败',
          content: '错误信息：' + errorMsg,
          showCancel: false
        })
      }
    }.bind(this)).catch(function(err) {
      wx.hideLoading()
      console.error('解散家庭 - 云函数调用异常')
      console.error('解散家庭 - 异常详情:', err)
      wx.showModal({
        title: '解散失败',
        content: '异常信息：' + (err.errMsg || err.message || JSON.stringify(err)),
        showCancel: false
      })
    }.bind(this))
  }
})

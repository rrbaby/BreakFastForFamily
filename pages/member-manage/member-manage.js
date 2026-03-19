const app = getApp()

Page({
  data: {
    members: [],
    inviteInfo: null,
    currentTab: 'members', // members / invite
    loading: false,
    hasPermission: false,
    permissionsConfig: {
      order: { name: '点餐权限', description: '允许在家庭内点餐' },
      menu_manage: { name: '菜单管理', description: '允许管理家庭菜单' },
      order_manage: { name: '订单管理', description: '允许处理订单' },
      member_manage: { name: '成员管理', description: '允许管理成员' },
      statistics: { name: '数据统计', description: '允许查看统计数据' }
    }
  },

  onLoad: function(options) {
    // 检查权限
    this.checkPermission()
    
    if (this.data.hasPermission) {
      this.loadMembers()
      this.loadPermissionsConfig()
    }
  },

  // 检查权限
  checkPermission: function() {
    const currentFamily = app.globalData.currentFamily
    const currentMember = app.globalData.currentMember
    
    if (currentMember && currentMember.permissions) {
      const hasPermission = currentMember.permissions.includes('member_manage')
      this.setData({ hasPermission })
      
      if (!hasPermission) {
        wx.showToast({
          title: '没有成员管理权限',
          icon: 'none'
        })
      }
    }
  },

  // 切换标签页
  switchTab: function(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({
      currentTab: tab
    })
    
    if (tab === 'invite' && !this.data.inviteInfo) {
      this.generateInvite()
    }
  },

  // 加载成员列表
  loadMembers: function() {
    const currentFamily = app.globalData.currentFamily
    if (!currentFamily) return
    
    this.setData({ loading: true })
    
    wx.cloud.callFunction({
      name: 'memberManage',
      data: {
        action: 'get_members',
        familyId: currentFamily._id
      }
    }).then(res => {
      if (res.result.success) {
        this.setData({
          members: res.result.data
        })
      } else {
        wx.showToast({
          title: res.result.message || '加载失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      console.error('加载成员列表失败:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }).finally(() => {
      this.setData({ loading: false })
    })
  },

  // 加载权限配置
  loadPermissionsConfig: function() {
    // 这里可以调用配置接口获取权限配置
    // 暂时使用本地配置
  },

  // 生成邀请链接
  generateInvite: function() {
    const currentFamily = app.globalData.currentFamily
    if (!currentFamily) return
    
    wx.showLoading({
      title: '生成中...',
      mask: true
    })
    
    wx.cloud.callFunction({
      name: 'memberManage',
      data: {
        action: 'generate_invite',
        familyId: currentFamily._id
      }
    }).then(res => {
      wx.hideLoading()
      
      if (res.result.success) {
        this.setData({
          inviteInfo: res.result.data
        })
      } else {
        wx.showToast({
          title: res.result.message || '生成失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      wx.hideLoading()
      console.error('生成邀请链接失败:', err)
      wx.showToast({
        title: '生成失败',
        icon: 'none'
      })
    })
  },

  // 复制邀请链接
  copyInviteLink: function() {
    if (!this.data.inviteInfo) return
    
    wx.setClipboardData({
      data: this.data.inviteInfo.inviteUrl,
      success: () => {
        wx.showToast({
          title: '链接已复制',
          icon: 'success'
        })
      }
    })
  },

  // 保存二维码
  saveQRCode: function() {
    if (!this.data.inviteInfo) return
    
    // 在实际环境中，这里应该调用保存图片的API
    wx.showToast({
      title: '二维码已保存',
      icon: 'success'
    })
  },

  // 更新成员权限
  updateMemberPermissions: function(e) {
    const { memberid } = e.currentTarget.dataset
    const permissions = e.detail.value
    
    const currentFamily = app.globalData.currentFamily
    if (!currentFamily) return
    
    wx.showLoading({
      title: '更新中...',
      mask: true
    })
    
    wx.cloud.callFunction({
      name: 'memberManage',
      data: {
        action: 'update_permissions',
        familyId: currentFamily._id,
        memberId: memberid,
        permissions: permissions
      }
    }).then(res => {
      wx.hideLoading()
      
      if (res.result.success) {
        wx.showToast({
          title: '权限更新成功',
          icon: 'success'
        })
        
        // 更新本地数据
        this.setData({
          members: this.data.members.map(member => 
            member.memberId === memberid ? { ...member, permissions } : member
          )
        })
      } else {
        wx.showToast({
          title: res.result.message || '更新失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      wx.hideLoading()
      console.error('更新成员权限失败:', err)
      wx.showToast({
        title: '更新失败',
        icon: 'none'
      })
    })
  },

  // 更新成员身份
  updateMemberIdentity: function(e) {
    const { memberid } = e.currentTarget.dataset
    const identity = e.detail.value
    
    const currentFamily = app.globalData.currentFamily
    if (!currentFamily) return
    
    wx.showLoading({
      title: '更新中...',
      mask: true
    })
    
    wx.cloud.callFunction({
      name: 'memberManage',
      data: {
        action: 'update_identity',
        familyId: currentFamily._id,
        memberId: memberid,
        identity: identity
      }
    }).then(res => {
      wx.hideLoading()
      
      if (res.result.success) {
        wx.showToast({
          title: '身份更新成功',
          icon: 'success'
        })
        
        // 更新本地数据
        this.setData({
          members: this.data.members.map(member => 
            member.memberId === memberid ? { ...member, identity } : member
          )
        })
      } else {
        wx.showToast({
          title: res.result.message || '更新失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      wx.hideLoading()
      console.error('更新成员身份失败:', err)
      wx.showToast({
        title: '更新失败',
        icon: 'none'
      })
    })
  },

  // 移除成员
  removeMember: function(e) {
    const { memberid, membername } = e.currentTarget.dataset
    
    wx.showModal({
      title: '确认移除',
      content: `确定要移除成员"${membername}"吗？`,
      confirmColor: '#ff4757',
      success: (res) => {
        if (res.confirm) {
          this.confirmRemoveMember(memberid)
        }
      }
    })
  },

  // 确认移除成员
  confirmRemoveMember: function(memberId) {
    const currentFamily = app.globalData.currentFamily
    if (!currentFamily) return
    
    wx.showLoading({
      title: '移除中...',
      mask: true
    })
    
    wx.cloud.callFunction({
      name: 'memberManage',
      data: {
        action: 'remove_member',
        familyId: currentFamily._id,
        memberId: memberId
      }
    }).then(res => {
      wx.hideLoading()
      
      if (res.result.success) {
        wx.showToast({
          title: '成员移除成功',
          icon: 'success'
        })
        
        // 更新本地数据
        this.setData({
          members: this.data.members.filter(member => member.memberId !== memberId)
        })
      } else {
        wx.showToast({
          title: res.result.message || '移除失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      wx.hideLoading()
      console.error('移除成员失败:', err)
      wx.showToast({
        title: '移除失败',
        icon: 'none'
      })
    })
  },

  // 刷新成员列表
  refreshMembers: function() {
    this.loadMembers()
  },

  // 刷新邀请链接
  refreshInvite: function() {
    this.generateInvite()
  }
})
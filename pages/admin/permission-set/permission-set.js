// pages/admin/permission-set/permission-set.js
const app = getApp()
const db = wx.cloud.database()

Page({
  data: {
    memberId: '',
    member: {
      nickname: '',
      identity: '',
      avatar: '',
      role: 'member',
      permissions: []
    },
    permissionList: [
      {
        key: 'menu',
        name: '菜单管理',
        desc: '管理菜单和菜品',
        icon: '📋',
        checked: false
      },
      {
        key: 'order',
        name: '订单查看',
        desc: '查看订单记录',
        icon: '📦',
        checked: false
      },
      {
        key: 'order_manage',
        name: '订单管理',
        desc: '处理和管理订单',
        icon: '📦',
        checked: false
      },
      {
        key: 'member_manage',
        name: '成员管理',
        desc: '管理家庭成员',
        icon: '👥',
        checked: false
      },
      {
        key: 'statistics',
        name: '数据统计',
        desc: '查看统计数据',
        icon: '📊',
        checked: false
      }
    ]
  },

  onLoad: function(options) {
    if (!options.id) {
      wx.showToast({
        title: '参数错误',
        icon: 'none'
      })
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
      return
    }

    this.setData({ memberId: options.id })
    this.loadMemberInfo(options.id)
  },

  // 加载成员信息
  loadMemberInfo: function(memberId) {
    wx.showLoading({ title: '加载中...' })

    db.collection('family_members').doc(memberId).get()
      .then(res => {
        const member = res.data
        const permissions = member.permissions || []

        // 更新权限列表的选中状态
        const permissionList = this.data.permissionList.map(item => ({
          ...item,
          checked: permissions.includes(item.key)
        }))

        this.setData({
          member: {
            nickname: member.nickname || '',
            identity: member.identity || '',
            avatar: member.avatar || '',
            role: member.role || 'member',
            permissions: permissions
          },
          permissionList: permissionList
        })

        wx.hideLoading()
      })
      .catch(err => {
        console.error('加载成员信息失败', err)
        wx.hideLoading()
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
  },

  // 修改角色
  onChangeRole: function(e) {
    const role = e.currentTarget.dataset.role
    this.setData({
      'member.role': role
    })
  },

  // 修改权限
  onPermissionChange: function(e) {
    const key = e.currentTarget.dataset.key
    const checked = e.detail.value

    const permissionList = this.data.permissionList.map(item => {
      if (item.key === key) {
        return { ...item, checked }
      }
      return item
    })

    this.setData({ permissionList })
  },

  // 保存
  onSave: function() {
    // 获取选中的权限
    const selectedPermissions = this.data.permissionList
      .filter(item => item.checked)
      .map(item => item.key)

    // 如果角色是超级管理员，添加所有权限
    let finalPermissions = selectedPermissions
    if (this.data.member.role === 'super_admin') {
      finalPermissions = ['menu', 'order', 'order_manage', 'member_manage', 'statistics']
    }

    wx.showLoading({ title: '保存中...' })

    db.collection('family_members').doc(this.data.memberId).update({
      data: {
        role: this.data.member.role,
        permissions: finalPermissions,
        updateTime: db.serverDate()
      }
    }).then(() => {
      wx.hideLoading()
      wx.showToast({
        title: '保存成功',
        icon: 'success'
      })

      // 更新本地存储的家庭信息
      const familyInfo = app.getFamilyInfo()
      if (familyInfo) {
        const userId = this.data.member.userId
        if (familyInfo.userId === userId) {
          familyInfo.role = this.data.member.role
          familyInfo.permissions = finalPermissions
          app.setFamilyInfo(familyInfo)
        }
      }

      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    }).catch(err => {
      console.error('保存失败', err)
      wx.hideLoading()
      wx.showToast({
        title: '保存失败',
        icon: 'none'
      })
    })
  },

  // 取消
  onCancel: function() {
    wx.navigateBack()
  }
})

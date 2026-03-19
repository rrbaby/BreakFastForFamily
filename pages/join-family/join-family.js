// pages/join-family/join-family.js
var app = getApp()
var db = wx.cloud.database()
var common = require('../../utils/common.js')

Page({
  data: {
    familyId: '',
    familyInfo: {},
    nickname: '',
    identity: '',
    applyReason: '',
    submitting: false,
    showStatusModal: false,
    statusModalTitle: '',
    statusModalText: ''
  },

  onLoad: function(options) {
    console.log('申请加入家庭页面加载, options:', options)

    var familyId = options.familyId
    if (!familyId) {
      wx.showToast({
        title: '家庭ID不存在',
        icon: 'none'
      })
      setTimeout(function() {
        wx.switchTab({
          url: '/pages/index/index'
        })
      }, 1500)
      return
    }

    this.setData({
      familyId: familyId
    })

    this.loadFamilyInfo()
    this.checkExistingApplication()
  },

  // 加载家庭信息
  loadFamilyInfo: function() {
    var self = this
    var familyId = this.data.familyId

    wx.showLoading({ title: '加载中...' })

    db.collection('families')
      .where({
        familyId: familyId
      })
      .get()
      .then(function(res) {
        console.log('加载家庭信息结果:', res.data)

        if (res.data.length === 0) {
          wx.hideLoading()
          self.showStatusModal('家庭不存在', '该家庭可能已被解散或ID不正确')
          return
        }

        var family = res.data[0]
        self.setData({
          familyInfo: family
        })
        wx.hideLoading()
      })
      .catch(function(err) {
        console.error('加载家庭信息失败', err)
        wx.hideLoading()
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
  },

  // 检查是否已有申请
  checkExistingApplication: function() {
    var self = this
    var userInfo = app.getUserInfo()
    if (!userInfo || !userInfo.openId) {
      return
    }

    var familyId = this.data.familyId

    db.collection('family_applications')
      .where({
        familyId: familyId,
        applicantOpenId: userInfo.openId,
        status: 'pending'
      })
      .get()
      .then(function(res) {
        console.log('检查现有申请结果:', res.data)

        if (res.data.length > 0) {
          // 已有待处理申请
          self.showStatusModal('申请待审核', '您已提交加入申请，请等待家庭管理员审核通过')
        }
      })
      .catch(function(err) {
        console.error('检查申请失败', err)
      })
  },

  // 检查是否已加入该家庭
  checkAlreadyJoined: function() {
    var self = this
    var userInfo = app.getUserInfo()
    var familyId = this.data.familyId

    if (!userInfo || !userInfo.openId) {
      return Promise.resolve(false)
    }

    return db.collection('family_members')
      .where({
        familyId: familyId,
        userId: userInfo.openId,
        status: 'active'
      })
      .get()
      .then(function(res) {
        console.log('检查是否已加入结果:', res.data)
        return res.data.length > 0
      })
      .catch(function(err) {
        console.error('检查是否已加入失败', err)
        return false
      })
  },

  // 输入事件
  onNicknameInput: function(e) {
    this.setData({
      nickname: e.detail.value
    })
  },

  onIdentityInput: function(e) {
    this.setData({
      identity: e.detail.value
    })
  },

  onReasonInput: function(e) {
    this.setData({
      applyReason: e.detail.value
    })
  },

  // 提交申请
  onSubmit: function() {
    var self = this
    var nickname = this.data.nickname.trim()
    var identity = this.data.identity.trim()
    var applyReason = this.data.applyReason.trim()

    // 表单验证
    if (!nickname) {
      wx.showToast({
        title: '请输入昵称',
        icon: 'none'
      })
      return
    }

    if (!identity) {
      wx.showToast({
        title: '请输入身份',
        icon: 'none'
      })
      return
    }

    // 检查是否已加入
    this.checkAlreadyJoined().then(function(joined) {
      if (joined) {
        self.showStatusModal('已加入家庭', '您已经是该家庭的成员，无需重复申请')
        return
      }

      // 提交申请
      self.submitApplication(nickname, identity, applyReason)
    })
  },

  // 提交申请到数据库
  submitApplication: function(nickname, identity, applyReason) {
    var self = this
    var userInfo = app.getUserInfo()
    var familyId = this.data.familyId

    if (!userInfo || !userInfo.openId) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      })
      return
    }

    this.setData({
      submitting: true
    })

    wx.showLoading({ title: '提交中...' })

    db.collection('family_applications').add({
      data: {
        familyId: familyId,
        familyName: this.data.familyInfo.familyName,
        applicantOpenId: userInfo.openId,
        applicantAvatar: userInfo.avatar || userInfo.avatarUrl || '',
        applicantNickname: nickname,
        identity: identity,
        applyReason: applyReason,
        status: 'pending',
        applyTime: new Date(),
        createTime: new Date()
      }
    }).then(function(res) {
      console.log('提交申请成功:', res)
      wx.hideLoading()

      self.setData({
        submitting: false
      })

      self.showStatusModal('申请提交成功', '您的申请已提交，请等待家庭管理员审核通过后即可加入家庭')

      // 清空表单
      self.setData({
        nickname: '',
        identity: '',
        applyReason: ''
      })
    }).catch(function(err) {
      console.error('提交申请失败', err)
      wx.hideLoading()

      self.setData({
        submitting: false
      })

      wx.showToast({
        title: '提交失败',
        icon: 'none'
      })
    })
  },

  // 取消
  onCancel: function() {
    wx.showModal({
      title: '确认取消',
      content: '确定要取消申请吗？',
      success: function(res) {
        if (res.confirm) {
          wx.switchTab({
            url: '/pages/index/index'
          })
        }
      }
    })
  },

  // 显示状态弹窗
  showStatusModal: function(title, text) {
    this.setData({
      showStatusModal: true,
      statusModalTitle: title,
      statusModalText: text
    })
  },

  // 关闭弹窗
  onCloseModal: function() {
    this.setData({
      showStatusModal: false
    })

    // 如果申请成功或已加入，返回首页
    if (this.data.statusModalTitle === '申请提交成功' ||
        this.data.statusModalTitle === '已加入家庭') {
      wx.switchTab({
        url: '/pages/index/index'
      })
    }
  },

  // 阻止事件冒泡
  onStopPropagation: function() {
    // 阻止点击弹窗内容时关闭弹窗
  }
})

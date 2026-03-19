// pages/admin/invite-list/invite-list.js
var app = getApp()
var db = wx.cloud.database()
var common = require('../../../utils/common.js')

Page({
  data: {
    applications: [],
    familyInfo: null,
    loading: false
  },

  onLoad: function () {
    console.log('申请列表页面加载')
    var familyInfo = app.getFamilyInfo()
    console.log('获取到的家庭信息:', familyInfo)

    this.setData({
      familyInfo: familyInfo
    })

    this.loadApplications()
  },

  onShow: function() {
    console.log('申请列表页面显示')
    this.loadApplications()
  },

  onPullDownRefresh: function() {
    this.loadApplications().then(function() {
      wx.stopPullDownRefresh()
    })
  },

  // 加载申请列表
  loadApplications: function() {
    var self = this
    wx.showLoading({ title: '加载中...' })

    var familyInfo = this.data.familyInfo || app.getFamilyInfo()
    if (!familyInfo || !familyInfo.familyId) {
      wx.hideLoading()
      wx.showToast({
        title: '家庭信息不完整',
        icon: 'none'
      })
      return Promise.reject()
    }

    console.log('加载申请列表 - familyId:', familyInfo.familyId)

    db.collection('family_applications')
      .where({
        familyId: familyInfo.familyId
      })
      .orderBy('applyTime', 'desc')
      .get()
      .then(function(res) {
        console.log('加载申请列表 - 查询结果:', res.data)

        var applications = res.data.map(function(app) {
          return {
            ...app,
            applyTimeStr: common.formatTime(app.applyTime),
            processTimeStr: app.processTime ? common.formatTime(app.processTime) : ''
          }
        })

        console.log('处理后的申请列表:', applications)

        self.setData({ applications: applications })
        wx.hideLoading()
      })
      .catch(function(err) {
        console.error('加载申请列表失败', err)
        wx.hideLoading()
        common.showError('加载失败')
      })
  },

  // 通过申请
  onApprove: function(e) {
    var index = e.currentTarget.dataset.index
    var application = this.data.applications[index]

    wx.showModal({
      title: '确认通过',
      content: '确定要通过"' + (application.applicantNickname || '未知用户') + '"的加入申请吗？',
      confirmText: '通过',
      success: function(res) {
        if (res.confirm) {
          this.processApplication(application._id, 'approved', application.applicantOpenId)
        }
      }.bind(this)
    })
  },

  // 拒绝申请
  onReject: function(e) {
    var index = e.currentTarget.dataset.index
    var application = this.data.applications[index]

    wx.showModal({
      title: '确认拒绝',
      content: '确定要拒绝"' + (application.applicantNickname || '未知用户') + '"的加入申请吗？',
      confirmText: '拒绝',
      confirmColor: '#ff4d4f',
      success: function(res) {
        if (res.confirm) {
          this.processApplication(application._id, 'rejected', null)
        }
      }.bind(this)
    })
  },

  // 处理申请
  processApplication: function(appId, status, applicantOpenId) {
    var self = this
    var familyInfo = this.data.familyInfo || app.getFamilyInfo()
    wx.showLoading({ title: '处理中...' })

    // 如果是通过，需要先添加成员到家庭
    if (status === 'approved' && applicantOpenId) {
      // 先获取申请信息（获取头像和昵称）
      db.collection('family_applications').doc(appId).get().then(function(appRes) {
        var application = appRes.data
        console.log('获取到申请信息:', application)

        // 添加到 family_members，包含头像和昵称
        return db.collection('family_members').add({
          data: {
            familyId: familyInfo.familyId,
            userId: applicantOpenId,
            avatar: application.applicantAvatar || '',
            nickname: application.applicantNickname || '',
            identity: application.identity || '成员',
            role: 'member',
            status: 'active',
            permissions: [],
            joinTime: new Date(),
            createTime: new Date()
          }
        })
      }).then(function() {
        console.log('添加家庭成员成功')

        // 再更新申请状态
        return db.collection('family_applications').doc(appId).update({
          data: {
            status: status,
            processTime: new Date(),
            processorId: app.getUserInfo().openId
          }
        })
      }).then(function() {
        wx.hideLoading()
        common.showSuccess('处理成功')
        self.loadApplications()
      }).catch(function(err) {
        console.error('处理失败', err)
        wx.hideLoading()
        common.showError('处理失败')
      })
    } else {
      // 拒绝，只更新申请状态
      db.collection('family_applications').doc(appId).update({
        data: {
          status: status,
          processTime: new Date(),
          processorId: app.getUserInfo().openId
        }
      }).then(function() {
        wx.hideLoading()
        common.showSuccess('处理成功')
        self.loadApplications()
      }).catch(function(err) {
        console.error('更新申请状态失败', err)
        wx.hideLoading()
        common.showError('处理失败')
      })
    }
  }
})

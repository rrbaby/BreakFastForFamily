// pages/admin/notifications/notifications.js
const app = getApp()
const db = wx.cloud.database()

Page({
  data: {
    notifications: [],
    loading: true
  },

  onLoad: function () {
    this.loadNotifications()
  },

  onShow: function() {
    this.loadNotifications()
  },

  loadNotifications: function() {
    const currentUser = app.getCurrentUser()
    if (!currentUser || !currentUser.isAdmin) {
      wx.showToast({
        title: '无权限访问',
        icon: 'none'
      })
      return
    }

    wx.showLoading({ title: '加载中...' })

    db.collection('admin_notifications')
      .orderBy('createTime', 'desc')
      .limit(50)
      .get()
      .then(res => {
        this.setData({
          notifications: res.data,
          loading: false
        })
        wx.hideLoading()
      })
      .catch(err => {
        console.error('加载通知失败', err)
        wx.hideLoading()
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
  },

  clearAll: function() {
    wx.showModal({
      title: '确认清除',
      content: '确定要清除所有通知吗？',
      success: (res) => {
        if (res.confirm) {
          // 这里可以添加清除逻辑，或者直接重新加载
          this.loadNotifications()
        }
      }
    })
  },

  markAsRead: function(e) {
    const id = e.currentTarget.dataset.id
    const index = e.currentTarget.dataset.index
    
    db.collection('admin_notifications').doc(id).update({
      data: {
        status: 'read',
        readTime: db.serverDate()
      }
    }).then(() => {
      const notifications = this.data.notifications
      notifications[index].status = 'read'
      this.setData({ notifications })
    }).catch(err => {
      console.error('标记已读失败', err)
    })
  }
})
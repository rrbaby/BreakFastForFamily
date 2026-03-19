// pages/debug-members/debug-members.js
const app = getApp()
const db = wx.cloud.database()

Page({
  data: {
    familyInfo: null,
    familyMembers: [],
    users: [],
    allMembers: [], // 所有成员（包括inactive）
    loading: false
  },

  onLoad: function() {
    this.setData({
      familyInfo: app.getFamilyInfo()
    })
    this.loadAllData()
  },

  loadAllData: function() {
    this.setData({ loading: true })

    Promise.all([
      this.loadFamilyMembers(),
      this.loadUsers(),
      this.loadAllMembers()
    ]).then(() => {
      this.setData({ loading: false })
    }).catch(err => {
      console.error('加载数据失败:', err)
      this.setData({ loading: false })
    })
  },

  // 加载活跃家庭成员
  loadFamilyMembers: function() {
    return db.collection('family_members').where({
      familyId: this.data.familyInfo.familyId,
      status: 'active'
    }).get().then(res => {
      console.log('活跃家庭成员:', res.data)
      this.setData({
        familyMembers: res.data
      })
    })
  },

  // 加载所有家庭成员（包括inactive）
  loadAllMembers: function() {
    return db.collection('family_members').where({
      familyId: this.data.familyInfo.familyId
    }).get().then(res => {
      console.log('所有家庭成员:', res.data)
      this.setData({
        allMembers: res.data
      })
    })
  },

  // 加载用户表数据
  loadUsers: function() {
    return db.collection('users').get().then(res => {
      console.log('用户表数据:', res.data)
      this.setData({
        users: res.data
      })
    })
  },

  // 清理重复成员
  cleanupDuplicateMembers: function() {
    wx.showModal({
      title: '确认清理',
      content: '将清理该家庭中重复的成员记录，只保留每个userId的最新一条记录，确定要继续吗？',
      success: (res) => {
        if (res.confirm) {
          this.performCleanup()
        }
      }
    })
  },

  // 执行清理
  performCleanup: function() {
    wx.showLoading({ title: '清理中...' })

    // 获取所有家庭成员
    db.collection('family_members').where({
      familyId: this.data.familyInfo.familyId
    }).get().then(res => {
      const members = res.data
      console.log('待清理成员:', members)

      // 按userId分组
      const memberGroups = {}
      members.forEach(member => {
        if (!member.userId) return

        if (!memberGroups[member.userId]) {
          memberGroups[member.userId] = []
        }
        memberGroups[member.userId].push(member)
      })

      console.log('成员分组:', memberGroups)

      // 找出重复的userId
      const duplicates = []
      Object.keys(memberGroups).forEach(userId => {
        if (memberGroups[userId].length > 1) {
          duplicates.push({
            userId: userId,
            members: memberGroups[userId]
          })
        }
      })

      console.log('重复的成员:', duplicates)

      if (duplicates.length === 0) {
        wx.hideLoading()
        wx.showToast({
          title: '没有重复成员',
          icon: 'none'
        })
        return
      }

      // 删除重复成员，保留每个userId的最新一条记录
      const deletePromises = []
      duplicates.forEach(duplicate => {
        // 按创建时间排序，保留最新的
        duplicate.members.sort((a, b) => {
          const timeA = a.createTime ? new Date(a.createTime).getTime() : 0
          const timeB = b.createTime ? new Date(b.createTime).getTime() : 0
          return timeB - timeA
        })

        // 保留第一条（最新的），删除其余的
        for (let i = 1; i < duplicate.members.length; i++) {
          console.log('删除重复成员:', duplicate.members[i]._id)
          deletePromises.push(
            db.collection('family_members').doc(duplicate.members[i]._id).remove()
          )
        }
      })

      return Promise.all(deletePromises)
    }).then(() => {
      wx.hideLoading()
      wx.showToast({
        title: '清理完成',
        icon: 'success'
      })
      // 重新加载数据
      this.loadAllData()
    }).catch(err => {
      wx.hideLoading()
      console.error('清理失败:', err)
      wx.showToast({
        title: '清理失败',
        icon: 'none'
      })
    })
  },

  // 手动添加调试日志
  addDebugLog: function() {
    console.log('========== 调试信息 ==========')
    console.log('家庭信息:', this.data.familyInfo)
    console.log('活跃家庭成员数:', this.data.familyMembers.length)
    console.log('所有成员数:', this.data.allMembers.length)
    console.log('用户总数:', this.data.users.length)

    // 检查重复
    const userIds = this.data.familyMembers.map(m => m.userId)
    const uniqueUserIds = [...new Set(userIds)]
    console.log('去重前userId数量:', userIds.length)
    console.log('去重后userId数量:', uniqueUserIds.length)
    console.log('重复的userId:', userIds.filter((id, index) => userIds.indexOf(id) !== index))

    wx.showToast({
      title: '日志已输出到控制台',
      icon: 'none'
    })
  },

  // 刷新
  onPullDownRefresh: function() {
    this.loadAllData().then(() => {
      wx.stopPullDownRefresh()
    })
  }
})

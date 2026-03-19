// pages/admin/menu-edit/menu-edit.js
const app = getApp()
const db = wx.cloud.database()
const common = require('../../../utils/common.js')

Page({
  data: {
    action: 'add', // add 或 edit
    menuId: '', // 编辑时的菜单ID
    mealTypes: [
      { key: 'breakfast', name: '早餐' },
      { key: 'lunch', name: '午餐' },
      { key: 'dinner', name: '晚餐' }
    ],
    categories: ['热菜', '凉菜', '主食', '汤品', '甜点', '饮品', '其他'],
    formData: {
      name: '',
      description: '',
      imageUrl: '',
      price: '',
      category: '其他',
      sort: '10',
      status: 'active',
      mealType: 'breakfast'
    }
  },

  onLoad: function(options) {
    console.log('menu-edit onLoad options:', options)

    // 设置操作类型
    if (options.action) {
      this.setData({ action: options.action })
    }

    // 如果是编辑模式，加载菜品数据
    if (options.action === 'edit' && options.id) {
      this.setData({ menuId: options.id })
      this.loadMenuItem(options.id)
    }
  },

  // 加载菜单项数据
  loadMenuItem: function(menuId) {
    wx.showLoading({ title: '加载中...' })

    db.collection('menus').doc(menuId).get()
      .then(res => {
        const item = res.data
        this.setData({
          formData: {
            name: item.name || '',
            description: item.description || '',
            imageUrl: item.imageUrl || '',
            price: item.price ? (item.price / 100).toFixed(2) : '',
            category: item.category || '其他',
            sort: item.sort ? item.sort.toString() : '10',
            status: item.status || 'active',
            mealType: item.mealType || 'breakfast'
          }
        })
        wx.hideLoading()
      })
      .catch(err => {
        console.error('加载菜品失败', err)
        wx.hideLoading()
        wx.showToast({ title: '加载失败', icon: 'none' })
      })
  },

  // 选择餐次
  selectMealType: function(e) {
    const mealType = e.currentTarget.dataset.mealtype
    this.setData({
      'formData.mealType': mealType
    })
  },

  // 选择分类
  selectCategory: function(e) {
    const category = e.currentTarget.dataset.category
    this.setData({
      'formData.category': category
    })
  },

  // 切换状态
  onStatusChange: function(e) {
    const status = e.currentTarget.dataset.status
    this.setData({
      'formData.status': status
    })
  },

  // 表单输入处理
  onInputChange: function(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value

    const formData = { ...this.data.formData }
    formData[field] = value
    this.setData({ formData })
  },

  // 图片上传
  onChooseImage: function() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: res => {
        const tempFilePath = res.tempFiles[0].tempFilePath

        wx.showLoading({ title: '上传中...' })

        // 上传到云存储
        const cloudPath = `menu/${common.generateFileName('menu')}.png`

        wx.cloud.uploadFile({
          cloudPath: cloudPath,
          filePath: tempFilePath,
          success: uploadRes => {
            const formData = { ...this.data.formData }
            formData.imageUrl = uploadRes.fileID
            this.setData({ formData })
            wx.hideLoading()
            wx.showToast({ title: '上传成功', icon: 'success' })
          },
          fail: err => {
            console.error('上传失败', err)
            wx.hideLoading()
            wx.showToast({ title: '上传失败', icon: 'none' })
          }
        })
      }
    })
  },

  // 提交表单
  onSubmit: function() {
    const { name, price, category, mealType } = this.data.formData

    // 验证
    if (!name || !name.trim()) {
      wx.showToast({ title: '请输入菜品名称', icon: 'none' })
      return
    }

    if (!price || !price.trim()) {
      wx.showToast({ title: '请输入价格', icon: 'none' })
      return
    }

    const priceValue = parseFloat(price)
    if (isNaN(priceValue) || priceValue <= 0) {
      wx.showToast({ title: '请输入正确的价格', icon: 'none' })
      return
    }

    const familyInfo = app.getFamilyInfo()
    if (!familyInfo) {
      wx.showToast({ title: '未选择家庭', icon: 'none' })
      return
    }

    const submitData = {
      familyId: familyInfo.familyId,
      name: name.trim(),
      description: this.data.formData.description.trim(),
      imageUrl: this.data.formData.imageUrl,
      price: Math.round(priceValue * 100), // 转换为分
      category: category || '其他',
      mealType: mealType || 'breakfast',
      status: this.data.formData.status,
      sort: parseInt(this.data.formData.sort) || 10,
      createTime: db.serverDate(),
      updateTime: db.serverDate()
    }

    wx.showLoading({ title: '保存中...' })

    if (this.data.action === 'edit') {
      // 更新
      db.collection('menus').doc(this.data.menuId).update({
        data: {
          ...submitData,
          updateTime: db.serverDate()
        }
      })
      .then(() => {
        wx.hideLoading()
        wx.showToast({ title: '更新成功', icon: 'success' })
        setTimeout(() => {
          wx.navigateBack()
        }, 1500)
      })
      .catch(err => {
        console.error('更新失败', err)
        wx.hideLoading()
        wx.showToast({ title: '更新失败', icon: 'none' })
      })
    } else {
      // 新增
      db.collection('menus').add({
        data: submitData
      })
      .then(() => {
        wx.hideLoading()
        wx.showToast({ title: '添加成功', icon: 'success' })
        setTimeout(() => {
          wx.navigateBack()
        }, 1500)
      })
      .catch(err => {
        console.error('添加失败', err)
        wx.hideLoading()
        wx.showToast({ title: '添加失败', icon: 'none' })
      })
    }
  },

  // 取消
  onCancel: function() {
    wx.navigateBack()
  }
})

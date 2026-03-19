// pages/admin/menu-manage/menu-manage.js
const app = getApp()
const db = wx.cloud.database()
const common = require('../../../utils/common.js')

Page({
  data: {
    menuList: [],
    selectedMealType: 'all',
    loading: true,
    familyInfo: null
  },

  onLoad: function() {
    this.setData({
      familyInfo: app.getFamilyInfo()
    })
    this.loadMenuList()
  },

  onShow: function() {
    // 页面显示时重新加载
    if (app.getFamilyInfo()) {
      this.loadMenuList()
    }
  },

  // 加载菜单列表
  loadMenuList: function() {
    this.setData({ loading: true })

    const query = {
      familyId: this.data.familyInfo.familyId
    }

    // 根据餐次筛选
    if (this.data.selectedMealType !== 'all') {
      query.mealType = this.data.selectedMealType
    }

    db.collection('menus').where(query)
      .orderBy('sort', 'asc')
      .orderBy('createTime', 'desc')
      .get()
      .then(res => {
        // 处理菜单数据，格式化价格
        const menuListWithPrice = res.data.map(item => ({
          ...item,
          priceDisplay: item.price ? (item.price / 100).toFixed(2) : '0.00'
        }))

        this.setData({
          menuList: menuListWithPrice,
          loading: false
        })
      })
      .catch(err => {
        console.error('加载菜单失败', err)
        this.setData({ loading: false })
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
  },

  // 按餐次筛选
  filterByMeal: function(e) {
    const mealType = e.currentTarget.dataset.mealtype
    this.setData({
      selectedMealType: mealType
    }, () => {
      this.loadMenuList()
    })
  },

  // 编辑菜品
  onEditMenu: function(e) {
    const menuId = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/admin/menu-edit/menu-edit?action=edit&id=${menuId}`
    })
  },

  // 新增菜品
  onAddMenu: function() {
    wx.navigateTo({
      url: `/pages/admin/menu-edit/menu-edit?action=add`
    })
  },

  // 下拉刷新
  onPullDownRefresh: function() {
    this.loadMenuList().then(() => {
      wx.stopPullDownRefresh()
    })
  }
})

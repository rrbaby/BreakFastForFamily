const app = getApp()

Page({
  data: {
    chefConfig: {
      breakfast: null,
      lunch: null,
      dinner: null
    },
    availableChefs: [],
    pickerOptions: [], // 带有"取消设置"选项的选择器数据
    pickerIndices: {
      breakfast: 0,
      lunch: 0,
      dinner: 0
    },
    tempChefConfig: { // 临时存储选择的主厨ID（未确认）
      breakfast: null,
      lunch: null,
      dinner: null
    },
    hasChanges: false, // 是否有未保存的更改
    loading: false,
    hasPermission: false
  },

  onLoad: function() {
    console.log('=== chef-config onLoad ===')
    console.log('chef-config onLoad - 页面数据初始化:', this.data)

    // 检查权限并加载数据
    this.checkPermission()
    // 注意：数据加载在 checkPermission 中处理
  },

  onShow: function() {
    console.log('=== chef-config onShow ===')
    console.log('chef-config onShow - pickerOptions 数量:', this.data.pickerOptions.length)
    console.log('chef-config onShow - pickerOptions 内容:', JSON.stringify(this.data.pickerOptions))
    console.log('chef-config onShow - hasPermission:', this.data.hasPermission)
  },

  // 检查权限
  checkPermission: function() {
    console.log('=== checkPermission 开始 ===')
    const familyInfo = app.getFamilyInfo()

    console.log('checkPermission - familyInfo:', JSON.stringify(familyInfo))

    if (familyInfo && familyInfo.permissions) {
      // 兼容 'menu' 和 'menu_manage' 两种权限名称
      const hasPermission = familyInfo.permissions.includes('menu') || familyInfo.permissions.includes('menu_manage')
      console.log('checkPermission - hasPermission:', hasPermission)
      console.log('checkPermission - permissions:', familyInfo.permissions)

      this.setData({ hasPermission })

      if (hasPermission) {
        console.log('checkPermission - 有权限，开始加载数据')
        // 有权限时加载数据
        this.loadChefConfig()
        this.loadAvailableChefs()
      } else {
        console.log('checkPermission - 没有权限')
        wx.showToast({
          title: '没有菜单管理权限',
          icon: 'none'
        })
      }
    } else {
      console.log('checkPermission - 没有家庭信息或权限信息')
      this.setData({ hasPermission: false })
      wx.showToast({
        title: '没有菜单管理权限',
        icon: 'none'
      })
    }
  },

  // 加载主厨配置
  loadChefConfig: function() {
    console.log('=== loadChefConfig 开始 ===')
    const familyInfo = app.getFamilyInfo()
    if (!familyInfo) {
      console.error('loadChefConfig - 未找到家庭信息')
      wx.showToast({
        title: '未选择家庭',
        icon: 'none'
      })
      return
    }

    console.log('loadChefConfig - familyId:', familyInfo.familyId)

    this.setData({ loading: true })

    wx.cloud.callFunction({
      name: 'chefConfig',
      data: {
        action: 'get_chef_config',
        familyId: familyInfo.familyId
      }
    }).then(res => {
      console.log('loadChefConfig - 云函数返回:', JSON.stringify(res))

      if (res.result && res.result.success) {
        console.log('loadChefConfig - 配置数据:', JSON.stringify(res.result.data))

        // 初始化临时配置，将已保存的配置作为默认值
        const tempChefConfig = {
          breakfast: res.result.data.breakfast?.chefMemberId || null,
          lunch: res.result.data.lunch?.chefMemberId || null,
          dinner: res.result.data.dinner?.chefMemberId || null
        }

        console.log('loadChefConfig - 初始化临时配置:', tempChefConfig)

        this.setData({
          chefConfig: res.result.data,
          tempChefConfig: tempChefConfig
        })
        // 更新 picker 的索引值
        this.updatePickerIndices()
      } else {
        console.error('loadChefConfig - 加载失败:', res.result?.message || '未知错误')
        wx.showToast({
          title: res.result?.message || '加载失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      console.error('loadChefConfig - 云函数调用失败:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }).finally(() => {
      this.setData({ loading: false })
    })
  },

  // 加载可用主厨列表
  loadAvailableChefs: function() {
    console.log('=== loadAvailableChefs 开始 ===')
    const familyInfo = app.getFamilyInfo()
    if (!familyInfo) {
      console.error('loadAvailableChefs - 未找到家庭信息')
      return
    }

    console.log('loadAvailableChefs - familyId:', familyInfo.familyId)

    wx.cloud.callFunction({
      name: 'chefConfig',
      data: {
        action: 'get_available_chefs',
        familyId: familyInfo.familyId
      }
    }).then(res => {
      console.log('loadAvailableChefs - 云函数返回:', JSON.stringify(res))

      if (res.result && res.result.success) {
        console.log('loadAvailableChefs - 可用主厨数量:', res.result.data.length)
        console.log('loadAvailableChefs - 可用主厨数据:', JSON.stringify(res.result.data))

        // 格式化昵称为"昵称【角色名字】"
        const formattedChefs = res.result.data.map(chef => ({
          ...chef,
          nickName: `${chef.nickName}【${chef.identity}】`
        }))

        this.setData({
          availableChefs: formattedChefs,
          pickerOptions: formattedChefs
        })
        // 更新 picker 的索引值
        this.updatePickerIndices()
      } else {
        console.error('loadAvailableChefs - 加载失败:', res.result?.message || '未知错误')
      }
    }).catch(err => {
      console.error('loadAvailableChefs - 云函数调用失败:', err)
    })
  },

  // 更新 picker 索引值
  updatePickerIndices: function() {
    const { availableChefs, chefConfig } = this.data
    const pickerIndices = {
      breakfast: -1,
      lunch: -1,
      dinner: -1
    }

    if (availableChefs.length > 0) {
      if (chefConfig.breakfast && chefConfig.breakfast.chefMemberId) {
        const index = availableChefs.findIndex(c => c.memberId === chefConfig.breakfast.chefMemberId)
        pickerIndices.breakfast = index >= 0 ? index : -1
      }

      if (chefConfig.lunch && chefConfig.lunch.chefMemberId) {
        const index = availableChefs.findIndex(c => c.memberId === chefConfig.lunch.chefMemberId)
        pickerIndices.lunch = index >= 0 ? index : -1
      }

      if (chefConfig.dinner && chefConfig.dinner.chefMemberId) {
        const index = availableChefs.findIndex(c => c.memberId === chefConfig.dinner.chefMemberId)
        pickerIndices.dinner = index >= 0 ? index : -1
      }
    }

    console.log('updatePickerIndices - pickerIndices:', pickerIndices)
    this.setData({ pickerIndices })
  },

  // 选择主厨
  selectChef: function(e) {
    const { mealtype } = e.currentTarget.dataset
    const pickerIndex = parseInt(e.detail.value) // picker 返回的是索引值

    console.log('=== selectChef 开始 ===')
    console.log('selectChef - mealtype:', mealtype)
    console.log('selectChef - pickerIndex:', pickerIndex)
    console.log('selectChef - pickerOptions:', JSON.stringify(this.data.pickerOptions))
    console.log('selectChef - pickerOptions.length:', this.data.pickerOptions.length)

    if (pickerIndex < 0 || pickerIndex >= this.data.pickerOptions.length) {
      // 无效选择
      console.warn('selectChef - 无效的选择器索引')
      return
    }

    const selectedOption = this.data.pickerOptions[pickerIndex]

    console.log('selectChef - selectedOption:', JSON.stringify(selectedOption))

    const chefMemberId = selectedOption.memberId

    console.log('selectChef - chefMemberId:', chefMemberId)

    if (selectedOption && chefMemberId) {
      console.log('selectChef - 存储临时配置，等待确认')
      // 存储到临时配置，不立即保存
      this.setData({
        [`pickerIndices.${mealtype}`]: pickerIndex,
        [`tempChefConfig.${mealtype}`]: chefMemberId,
        hasChanges: true
      })
    } else {
      console.warn('selectChef - 选择无效，没有有效的chefMemberId')
    }
  },

  // 确认保存配置
  confirmConfig: function() {
    console.log('=== confirmConfig 开始 ===')
    const { tempChefConfig, chefConfig, hasChanges } = this.data

    console.log('confirmConfig - tempChefConfig 完整数据:', JSON.stringify(tempChefConfig))
    console.log('confirmConfig - chefConfig 完整数据:', JSON.stringify(chefConfig))
    console.log('confirmConfig - hasChanges:', hasChanges)

    if (!hasChanges) {
      wx.showToast({
        title: '没有更改需要保存',
        icon: 'none'
      })
      return
    }

    console.log('confirmConfig - 临时配置:', tempChefConfig)
    console.log('confirmConfig - 原始配置:', chefConfig)

    // 对比临时配置和原始配置，只保存有变化的餐次
    const configData = {}
    const mealTypes = ['breakfast', 'lunch', 'dinner']

    mealTypes.forEach(mealType => {
      const newChefId = tempChefConfig[mealType]
      const oldConfig = chefConfig[mealType]
      const oldChefId = oldConfig?.chefMemberId

      console.log(`confirmConfig - ${mealType} 对比: newChefId=${newChefId}, oldChefId=${oldChefId}, 是否相等=${newChefId === oldChefId}`)

      // 只有当值发生变化时才保存
      if (newChefId !== oldChefId) {
        configData[mealType] = newChefId
        console.log(`confirmConfig - ${mealType} 配置变化: ${oldChefId} -> ${newChefId}`)
      }
    })

    console.log('confirmConfig - 待保存的配置数据:', JSON.stringify(configData))
    console.log('confirmConfig - 待保存的配置键:', Object.keys(configData))

    if (Object.keys(configData).length === 0) {
      wx.showToast({
        title: '没有更改需要保存',
        icon: 'none'
      })
      return
    }

    const familyInfo = app.getFamilyInfo()
    if (!familyInfo) {
      console.error('confirmConfig - 未找到家庭信息')
      return
    }

    wx.showLoading({
      title: '保存中...',
      mask: true
    })

    // 批量保存配置到云函数
    wx.cloud.callFunction({
      name: 'chefConfig',
      data: {
        action: 'update_chef_config',
        familyId: familyInfo.familyId,
        configData: configData
      }
    }).then(res => {
      wx.hideLoading()

      console.log('confirmConfig - 保存结果:', JSON.stringify(res))

      if (res.result && res.result.success) {
        wx.showToast({
          title: '保存成功',
          icon: 'success'
        })

        // 清空临时配置
        this.setData({
          tempChefConfig: {
            breakfast: null,
            lunch: null,
            dinner: null
          },
          hasChanges: false
        })

        // 重新加载配置
        this.loadChefConfig()
      } else {
        console.error('confirmConfig - 保存失败:', res)
        wx.showToast({
          title: res.result?.message || '保存失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      wx.hideLoading()
      console.error('confirmConfig - 保存失败:', err)
      wx.showToast({
        title: '保存失败',
        icon: 'none'
      })
    })
  },

  // 取消更改
  cancelChanges: function() {
    console.log('=== cancelChanges ===')
    // 重新加载配置，恢复到原始状态
    this.setData({
      tempChefConfig: {
        breakfast: null,
        lunch: null,
        dinner: null
      },
      hasChanges: false
    })
    this.loadChefConfig()
  },

  // 更新主厨配置
  updateChefConfig: function(mealType, chefMemberId) {
    const familyInfo = app.getFamilyInfo()
    if (!familyInfo) {
      console.error('updateChefConfig - 未找到家庭信息')
      return
    }

    console.log('=== updateChefConfig 开始 ===')
    console.log('updateChefConfig - mealType:', mealType)
    console.log('updateChefConfig - chefMemberId:', chefMemberId)
    console.log('updateChefConfig - familyId:', familyInfo.familyId)

    wx.showLoading({
      title: '配置中...',
      mask: true
    })

    wx.cloud.callFunction({
      name: 'chefConfig',
      data: {
        action: 'set_chef_config',
        familyId: familyInfo.familyId,
        mealType: mealType,
        chefMemberId: chefMemberId
      }
    }).then(res => {
      wx.hideLoading()

      console.log('updateChefConfig - 云函数返回:', JSON.stringify(res))

      if (res.result && res.result.success) {
        wx.showToast({
          title: '配置成功',
          icon: 'success'
        })

        console.log('updateChefConfig - 配置成功，重新加载配置')
        // 重新加载配置（这会自动更新 picker 索引）
        this.loadChefConfig()
      } else {
        console.error('updateChefConfig - 配置失败:', res.result?.message || '未知错误')
        wx.showToast({
          title: res.result?.message || '配置失败',
          icon: 'none'
        })
      }
    }).catch(err => {
      wx.hideLoading()
      console.error('updateChefConfig - 云函数调用失败:', err)
      wx.showToast({
        title: '配置失败',
        icon: 'none'
      })
    })
  },

  // 获取餐次名称
  getMealTypeName: function(mealType) {
    const names = {
      breakfast: '早餐',
      lunch: '午餐',
      dinner: '晚餐'
    }
    return names[mealType] || mealType
  }
})
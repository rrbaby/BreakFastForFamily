// 测试脚本：清空菜单数据
// 在小程序控制台运行此脚本

// 配置参数
const FAMILY_ID = 'family_1773373229666_ho4rl116o'; // 修改为你的 familyId

// 调用云函数清空菜单
wx.cloud.callFunction({
  name: 'clearMenu',
  data: {
    familyId: FAMILY_ID,
    confirmPassword: 'DELETE_ALL_MENUS' // 确认密码，防止误操作
  },
  success: res => {
    if (res.result.success) {
      console.log('✅ 清空菜单成功:', res.result.message);
      console.log('📊 删除数量:', res.result.deletedCount);
      wx.showToast({
        title: '清空成功',
        icon: 'success'
      });
    } else {
      console.error('❌ 清空菜单失败:', res.result.error);
      wx.showToast({
        title: '清空失败: ' + res.result.error,
        icon: 'none'
      });
    }
  },
  fail: err => {
    console.error('❌ 调用云函数失败:', err);
    wx.showToast({
      title: '调用失败',
      icon: 'none'
    });
  }
});

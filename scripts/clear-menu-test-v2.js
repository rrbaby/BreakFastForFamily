// 测试脚本：完全清空菜单数据并检查索引
// 在小程序控制台运行此脚本

const FAMILY_ID = 'family_1773373229666_ho4rl116o';

console.log('开始清空菜单数据...');

// 步骤1: 先查询现有数据
console.log('步骤1: 查询现有数据');
db.collection('menus').where({
  familyId: FAMILY_ID
}).get().then(res => {
  console.log('现有数据数量:', res.data.length);
  if (res.data.length === 0) {
    console.log('✅ 数据库已是空的，可以直接导入');
    return;
  }

  // 步骤2: 逐条删除
  console.log('步骤2: 开始删除数据...');
  let deleteCount = 0;
  let processedCount = 0;

  const deletePromises = res.data.map(item => {
    return db.collection('menus').doc(item._id).remove().then(() => {
      deleteCount++;
      processedCount++;
      console.log(`删除进度: ${processedCount}/${res.data.length}, 成功: ${deleteCount}`);
    }).catch(err => {
      processedCount++;
      console.error(`删除失败 ID: ${item._id}`, err);
    });
  });

  Promise.all(deletePromises).then(() => {
    console.log('✅ 清空完成！');
    console.log(`成功删除: ${deleteCount} 条`);
    console.log(`总共处理: ${processedCount} 条`);
    console.log('\n现在可以导入新数据了');
    wx.showToast({
      title: '清空成功',
      icon: 'success'
    });
  }).catch(err => {
    console.error('❌ 清空过程中出错:', err);
    wx.showToast({
      title: '清空失败',
      icon: 'none'
    });
  });

}).catch(err => {
  console.error('❌ 查询失败:', err);
});

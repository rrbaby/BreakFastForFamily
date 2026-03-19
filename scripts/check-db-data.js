// 检查数据库中的菜单数据
// 在小程序控制台运行

const FAMILY_ID = 'family_1773373229666_ho4rl116o';

console.log('检查数据库中的菜单数据...\n');

// 查询所有该 familyId 的数据
db.collection('menus').where({
  familyId: FAMILY_ID
}).get().then(res => {
  console.log(`✅ 查询成功，共找到 ${res.data.length} 条数据\n`);

  if (res.data.length === 0) {
    console.log('数据库是空的，可以直接导入新数据');
    return;
  }

  // 统计各分类
  const categoryCount = {};
  const mealTypeCount = {};

  res.data.forEach(item => {
    const cat = item.category;
    const meal = item.mealType;

    categoryCount[cat] = (categoryCount[cat] || 0) + 1;
    mealTypeCount[meal] = (mealTypeCount[meal] || 0) + 1;
  });

  console.log('现有数据分类统计:');
  Object.entries(categoryCount).sort((a, b) => b[1] - a[1]).forEach(([cat, count]) => {
    console.log(`  ${cat}: ${count} 条`);
  });

  console.log('\n现有数据餐次统计:');
  Object.entries(mealTypeCount).forEach(([meal, count]) => {
    console.log(`  ${meal}: ${count} 条`);
  });

  console.log('\n数据样例（前5条）:');
  res.data.slice(0, 5).forEach((item, index) => {
    console.log(`\n${index + 1}. ${item.name}`);
    console.log(`   分类: ${item.category}`);
    console.log(`   餐次: ${item.mealType}`);
    console.log(`   价格: ${item.price}分`);
  });

  console.log(`\n⚠️ 数据库中已有 ${res.data.length} 条数据，需要先清空才能导入！`);

}).catch(err => {
  console.error('❌ 查询失败:', err);
  console.error(err);
});

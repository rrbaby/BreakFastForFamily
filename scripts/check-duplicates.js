const fs = require('fs');
const path = require('path');

const inputFile = path.join(__dirname, 'menu-data-final.json');

console.log('检查导入数据的重复问题...\n');

try {
  const lines = fs.readFileSync(inputFile, 'utf8').split('\n').filter(line => line.trim());

  console.log(`总数据量: ${lines.length} 条\n`);

  // 统计各分类数量
  const categoryCount = {};
  const mealTypeCount = {};

  lines.forEach((line, index) => {
    const item = JSON.parse(line);
    const cat = item.category;
    const meal = item.mealType;

    categoryCount[cat] = (categoryCount[cat] || 0) + 1;
    mealTypeCount[meal] = (mealTypeCount[meal] || 0) + 1;
  });

  console.log('分类统计:');
  Object.entries(categoryCount).sort((a, b) => b[1] - a[1]).forEach(([cat, count]) => {
    console.log(`  ${cat}: ${count} 条`);
  });

  console.log('\n餐次统计:');
  Object.entries(mealTypeCount).forEach(([meal, count]) => {
    console.log(`  ${meal}: ${count} 条`);
  });

  // 检查是否有完全相同的记录
  console.log('\n检查是否有完全重复的记录...');
  const seen = new Set();
  const duplicates = [];

  lines.forEach((line, index) => {
    const item = JSON.parse(line);
    const key = `${item.name}_${item.category}_${item.mealType}`;

    if (seen.has(key)) {
      duplicates.push({
        index: index + 1,
        name: item.name,
        category: item.category,
        mealType: item.mealType
      });
    } else {
      seen.add(key);
    }
  });

  if (duplicates.length > 0) {
    console.log(`⚠️ 发现 ${duplicates.length} 条重复记录:`);
    duplicates.forEach(dup => {
      console.log(`  第${dup.index}行: ${dup.name} (${dup.category} - ${dup.mealType})`);
    });
  } else {
    console.log('✅ 没有发现完全重复的记录');
  }

  console.log('\n数据检查完成！');

} catch (error) {
  console.error('❌ 检查失败:', error.message);
}

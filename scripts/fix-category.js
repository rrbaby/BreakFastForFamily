const fs = require('fs');
const path = require('path');

const inputFile = path.join(__dirname, 'menu-data-final.json');
const outputFile = path.join(__dirname, 'menu-data-final.json');

console.log('修正 category 字段值...\n');

try {
  const lines = fs.readFileSync(inputFile, 'utf8').split('\n').filter(line => line.trim());

  console.log(`📖 读取文件: ${inputFile}`);
  console.log(`📊 共 ${lines.length} 行数据\n`);

  // category 映射规则：根据 mealType 设置对应的 category
  const categoryMap = {
    'breakfast': '早餐',
    'lunch': '中餐',
    'dinner': '晚餐'
  };

  let modifiedCount = 0;

  // 修正 category
  const processedLines = lines.map((line, index) => {
    const item = JSON.parse(line);
    const oldCategory = item.category;
    const newCategory = categoryMap[item.mealType] || item.mealType;

    item.category = newCategory;

    if (oldCategory !== newCategory) {
      modifiedCount++;
      console.log(`✅ 第 ${index + 1} 行: ${item.name}`);
      console.log(`   ${oldCategory} → ${newCategory}`);
    }

    return JSON.stringify(item);
  });

  // 写入文件
  fs.writeFileSync(outputFile, processedLines.join('\n'), 'utf8');

  console.log(`\n${'='.repeat(50)}`);
  console.log(`✅ Category 修正完成！`);
  console.log(`📁 输出文件: ${outputFile}`);
  console.log(`📊 共修正 ${modifiedCount} 条数据`);
  console.log(`${'='.repeat(50)}`);

  // 显示分类统计
  console.log(`\n📊 新的分类统计:`);
  const categoryCount = {};
  processedLines.forEach(line => {
    const item = JSON.parse(line);
    categoryCount[item.category] = (categoryCount[item.category] || 0) + 1;
  });

  Object.entries(categoryCount).forEach(([cat, count]) => {
    console.log(`   ${cat}: ${count} 条`);
  });

  console.log(`\n📝 现在可以使用 ${path.basename(outputFile)} 导入数据库了！`);

} catch (error) {
  console.error('❌ 修正失败:', error.message);
  console.error(error.stack);
  process.exit(1);
}

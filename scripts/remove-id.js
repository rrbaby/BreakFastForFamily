const fs = require('fs');
const path = require('path');

const inputFile = path.join(__dirname, 'menu-data-final.jsonl');
const outputFile = path.join(__dirname, 'menu-data-final.json');

try {
  console.log('📖 读取文件:', inputFile);

  // 读取 JSON Lines 文件
  const lines = fs.readFileSync(inputFile, 'utf8').split('\n').filter(line => line.trim());

  console.log('📊 共', lines.length, '行数据\n');

  // 删除 _id 字段
  const processedLines = lines.map((line, index) => {
    const item = JSON.parse(line);
    delete item._id; // 删除 _id 字段
    const newLine = JSON.stringify(item);
    console.log(`✅ 处理第 ${index + 1} 行: ${item.name} (已删除 _id)`);
    return newLine;
  });

  // 写入最终文件
  fs.writeFileSync(outputFile, processedLines.join('\n'), 'utf8');

  console.log(`\n${'='.repeat(50)}`);
  console.log(`✅ _id 字段删除成功！`);
  console.log(`📁 输出文件: ${outputFile}`);
  console.log(`📊 共处理 ${processedLines.length} 条数据`);
  console.log(`${'='.repeat(50)}`);
  console.log(`\n📝 下一步:`);
  console.log(`   1. 云数据库会自动生成 _id`);
  console.log(`   2. 使用 ${path.basename(outputFile)} 导入数据库`);
  console.log(`   3. 确保导入格式选择 "JSON Lines"\n`);

} catch (error) {
  console.error('❌ 处理失败:', error.message);
  console.error(error.stack);
  process.exit(1);
}

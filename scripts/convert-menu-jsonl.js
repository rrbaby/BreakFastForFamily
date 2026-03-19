const fs = require('fs');
const path = require('path');

// 读取 JSON 数组格式文件
const inputFile = path.join(__dirname, 'menu-data.json');
const outputFile = path.join(__dirname, 'menu-data.jsonl');

try {
  // 读取原始数据
  const rawData = fs.readFileSync(inputFile, 'utf8');
  const menuData = JSON.parse(rawData);

  // 转换为 JSON Lines 格式（每行一个 JSON 对象）
  const jsonlContent = menuData.map(item => JSON.stringify(item)).join('\n');

  // 写入新文件
  fs.writeFileSync(outputFile, jsonlContent, 'utf8');

  console.log(`✅ 转换成功！`);
  console.log(`📁 输入文件: ${inputFile}`);
  console.log(`📁 输出文件: ${outputFile}`);
  console.log(`📊 共转换 ${menuData.length} 条数据`);
  console.log(`\n⚠️  导入前请先将输出文件中的 "FAMILY_ID_HERE" 替换为实际的 familyId`);

} catch (error) {
  console.error('❌ 转换失败:', error.message);
  process.exit(1);
}

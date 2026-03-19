const fs = require('fs');
const path = require('path');

// 配置实际的 familyId - 请修改这里
const FAMILY_ID = 'YOUR_FAMILY_ID_HERE'; // ⚠️ 请在此处替换为实际的 familyId

const inputFile = path.join(__dirname, 'menu-data.jsonl');
const outputFile = path.join(__dirname, 'menu-data-final.jsonl');

try {
  // 读取 JSON Lines 文件
  const lines = fs.readFileSync(inputFile, 'utf8').split('\n').filter(line => line.trim());

  console.log(`📖 读取文件: ${inputFile}`);
  console.log(`📊 共 ${lines.length} 行数据\n`);

  // 替换 familyId
  const processedLines = lines.map((line, index) => {
    const item = JSON.parse(line);
    item.familyId = FAMILY_ID;
    const newLine = JSON.stringify(item);
    console.log(`✅ 处理第 ${index + 1} 行: ${item.name} -> familyId: ${FAMILY_ID}`);
    return newLine;
  });

  // 写入最终文件
  fs.writeFileSync(outputFile, processedLines.join('\n'), 'utf8');

  console.log(`\n${'='.repeat(50)}`);
  console.log(`✅ familyId 替换成功！`);
  console.log(`📁 输出文件: ${outputFile}`);
  console.log(`🔑 familyId: ${FAMILY_ID}`);
  console.log(`📊 共处理 ${processedLines.length} 条数据`);
  console.log(`${'='.repeat(50)}`);
  console.log(`\n⚠️  请确认 familyId 正确后，使用 ${outputFile} 进行数据库导入`);

} catch (error) {
  console.error('❌ 替换失败:', error.message);
  console.error(error.stack);
  process.exit(1);
}

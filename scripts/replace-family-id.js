const fs = require('fs');
const path = require('path');

// 配置实际的 familyId
const FAMILY_ID = 'family_1773373229666_ho4rl116o'; // ⚠️ 请在此处替换为实际的 familyId

const inputFile = path.join(__dirname, 'menu-data.jsonl');
const outputFile = path.join(__dirname, 'menu-data-final.jsonl');

try {
  // 读取 JSON Lines 文件
  const lines = fs.readFileSync(inputFile, 'utf8').split('\n').filter(line => line.trim());

  // 替换 familyId
  const processedLines = lines.map(line => {
    const item = JSON.parse(line);
    item.familyId = FAMILY_ID;
    return JSON.stringify(item);
  });

  // 写入最终文件
  fs.writeFileSync(outputFile, processedLines.join('\n'), 'utf8');

  console.log(`✅ familyId 替换成功！`);
  console.log(`📁 输入文件: ${inputFile}`);
  console.log(`📁 输出文件: ${outputFile}`);
  console.log(`🔑 familyId: ${FAMILY_ID}`);
  console.log(`📊 共处理 ${processedLines.length} 条数据`);
  console.log(`\n📝 请使用 ${outputFile} 进行数据库导入`);

} catch (error) {
  console.error('❌ 替换失败:', error.message);
  process.exit(1);
}

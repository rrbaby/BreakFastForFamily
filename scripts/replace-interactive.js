const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const inputFile = path.join(__dirname, 'menu-data.jsonl');
const outputFile = path.join(__dirname, 'menu-data-final.jsonl');

console.log('========================================');
console.log('  菜单数据 familyId 替换工具');
console.log('========================================\n');

// 检查输入文件是否存在
if (!fs.existsSync(inputFile)) {
  console.error('❌ 错误: 找不到输入文件 menu-data.jsonl');
  console.log('   请先运行 convert-menu-jsonl.js 生成 JSON Lines 文件\n');
  rl.close();
  process.exit(1);
}

rl.question('请输入你的 familyId: ', (familyId) => {
  if (!familyId || familyId.trim() === '') {
    console.error('❌ 错误: familyId 不能为空\n');
    rl.close();
    process.exit(1);
  }

  familyId = familyId.trim();

  console.log(`\n📖 读取文件: ${inputFile}`);
  console.log(`🔑 使用 familyId: ${familyId}\n`);

  try {
    // 读取 JSON Lines 文件
    const lines = fs.readFileSync(inputFile, 'utf8').split('\n').filter(line => line.trim());

    console.log(`📊 共 ${lines.length} 行数据`);
    console.log(`开始处理...\n`);

    // 替换 familyId
    let processedCount = 0;
    const processedLines = lines.map((line, index) => {
      const item = JSON.parse(line);
      item.familyId = familyId;
      processedCount++;
      return JSON.stringify(item);
    });

    // 写入最终文件
    fs.writeFileSync(outputFile, processedLines.join('\n'), 'utf8');

    console.log(`\n${'='.repeat(50)}`);
    console.log(`✅ 替换成功！`);
    console.log(`📁 输出文件: ${outputFile}`);
    console.log(`🔑 familyId: ${familyId}`);
    console.log(`📊 共处理 ${processedCount} 条数据`);
    console.log(`${'='.repeat(50)}`);
    console.log(`\n📝 下一步:`);
    console.log(`   1. 打开 ${path.basename(outputFile)} 确认 familyId 已正确替换`);
    console.log(`   2. 在腾讯云控制台使用此文件导入数据库`);
    console.log(`   3. 确保导入格式选择 "JSON Lines"\n`);

  } catch (error) {
    console.error('\n❌ 替换失败:', error.message);
    console.error(error.stack);
  }

  rl.close();
});

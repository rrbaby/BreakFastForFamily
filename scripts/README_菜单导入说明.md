# 菜单数据导入说明

## ⚠️ 重要提示

如果数据库中已有菜单数据导致导入失败，需要先清空集合！

## 问题原因
腾讯云数据库导入需要 **JSON Lines 格式**（每行一个独立的 JSON 对象），而不是 JSON 数组格式。

## 已完成转换

### 1. 生成 JSON Lines 格式文件
已将 `menu-data.json`（JSON 数组）转换为 `menu-data.jsonl`（JSON Lines 格式）

**JSON Lines 格式示例:**
```json
{"_id":"breakfast_001","familyId":"FAMILY_ID_HERE","name":"经典白粥","price":300,...}
{"_id":"breakfast_002","familyId":"FAMILY_ID_HERE","name":"皮蛋瘦肉粥","price":500,...}
{"_id":"breakfast_003","familyId":"FAMILY_ID_HERE","name":"鲜肉包","price":200,...}
```

### 2. 替换 familyId

在导入前，需要将 `FAMILY_ID_HERE` 替换为实际的 familyId：

#### 方法一: 使用脚本替换（推荐）
1. 打开 `replace-family-id.js`
2. 修改第 4 行的 `FAMILY_ID` 为实际的 familyId
3. 运行脚本：
   ```bash
   cd scripts
   node replace-family-id.js
   ```
4. 使用生成的 `menu-data-final.jsonl` 进行导入

#### 方法二: 手动替换
1. 打开 `menu-data.jsonl`
2. 使用编辑器的全局替换功能
3. 将 `FAMILY_ID_HERE` 替换为实际的 familyId
4. 保存文件

## 数据统计
- 早餐菜单: 10 项
- 午餐菜单: 10 项
- 晚餐菜单: 10 项
- **总计: 30 项**

## 数据库导入步骤

### 在腾讯云控制台操作：
1. 进入云开发控制台
2. 选择数据库 → menus 集合（注意是 menus 复数形式）
3. 点击「导入」按钮
4. 选择 `menu-data-final.json` 文件（⚠️ 注意是 .json 扩展名，不是 .jsonl）
5. 确认导入格式为 **JSON Lines**（文件虽然是 .json，但内容是 JSON Lines 格式）
6. 点击「开始导入」

### 重要说明：
- ⚠️ **文件扩展名必须是 .json**，腾讯云不支持 .jsonl 扩展名
- ⚠️ **导入格式选择 "JSON Lines"**，因为文件内容是每行一个 JSON 对象
- ⚠️ **集合名称是 menus**（复数），不是 menu（单数）

### 注意事项
- ⚠️ 确保已替换 `familyId` 为实际值
- ⚠️ 导入前请确认 menu 集合已创建
- ⚠️ 如果集合中已有数据，导入会覆盖相同 _id 的记录
- ⚠️ price 字段单位为"分"（例如 300 = 3元）

## 字段说明
- `_id`: 菜品唯一标识
- `familyId`: 家庭ID（需替换为实际值）
- `name`: 菜品名称
- `price`: 价格（单位：分）
- `imageUrl`: 图片URL（目前为空）
- `description`: 菜品描述
- `category`: 分类（主食/饮品/热菜/凉菜/汤品）
- `mealType`: 餐次（breakfast/lunch/dinner）
- `status`: 状态（active/inactive）
- `sort`: 排序号
- `createTime`: 创建时间
- `updateTime`: 更新时间

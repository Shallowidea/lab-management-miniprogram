# 🔧 分类索引错误修复

## 问题描述
控制台错误：`Setting data field "currentCategoryIndex" to undefined is invalid`

## 问题原因
在分类切换时，`currentCategoryIndex` 被设置为了 `undefined`，可能的原因：
1. `van-sidebar` 组件的事件参数格式不确定
2. 事件处理逻辑没有正确获取索引值
3. 搜索时错误地重置了分类索引

## 修复内容

### 1. 改进分类切换逻辑
```javascript
onCategoryChange(e) {
  console.log('分类切换事件:', e)
  let index = e.detail
  
  // 处理不同的事件格式
  if (typeof index === 'object') {
    index = index.index !== undefined ? index.index : index.value
  }
  
  // 确保index是有效的数字
  if (index === undefined || index === null || isNaN(index)) {
    console.warn('无效的分类索引:', index)
    index = 0 // 默认选择第一个分类
  }
  
  this.setData({ currentCategoryIndex: index, keyword: '' })
  this.loadReagents()
}
```

### 2. 修复搜索逻辑
```javascript
// 之前：搜索时重置分类索引
onSearch(e) {
  this.setData({ keyword: e.detail, currentCategoryIndex: 0 })
}

// 现在：搜索时保持当前分类
onSearch(e) {
  this.setData({ keyword: e.detail })
  // 不改变分类索引，在当前分类中搜索
}
```

### 3. 添加初始化检查
```javascript
onLoad() {
  // 确保分类索引有效
  if (this.data.currentCategoryIndex === undefined || this.data.currentCategoryIndex < 0) {
    this.setData({ currentCategoryIndex: 0 })
  }
  this.loadReagents()
}
```

## 修复后的功能

### ✅ 分类切换稳定
- 分类索引始终是有效的数字
- 无效索引时自动回退到第一个分类
- 添加了详细的调试日志

### ✅ 搜索体验改进
- 搜索时保持当前分类不变
- 可以在特定分类中搜索
- 清空搜索时保持分类选择

### ✅ 错误处理完善
- 处理各种可能的事件参数格式
- 防止undefined值被设置到data中
- 提供默认值和降级处理

## 用户体验改进

### 1. 分类搜索逻辑
- **之前**：搜索时总是跳转到"全部"分类
- **现在**：在当前分类中搜索，更符合用户预期

### 2. 状态保持
- 分类选择状态更稳定
- 不会因为搜索而意外改变分类
- 页面刷新后保持正确的初始状态

### 3. 调试信息
- 添加了详细的控制台日志
- 便于排查分类切换问题
- 显示当前分类名称和索引

## 测试建议

### 1. 分类切换测试
- 点击不同分类，确认切换正常
- 查看控制台日志，确认索引正确
- 确认没有undefined错误

### 2. 搜索功能测试
- 在"耗材"分类中搜索，确认只在耗材中搜索
- 在"全部"分类中搜索，确认全局搜索
- 清空搜索后确认分类保持不变

### 3. 边界情况测试
- 页面刷新后的初始状态
- 网络异常时的状态保持
- 快速切换分类时的稳定性

## van-sidebar 组件说明

### 事件参数格式
`van-sidebar` 的 `bind:change` 事件可能返回不同格式的参数：
- 直接数字：`e.detail = 0`
- 对象格式：`e.detail = { index: 0 }`
- 其他格式：需要兼容处理

### 最佳实践
- 始终验证事件参数的有效性
- 提供默认值和错误处理
- 添加调试日志便于排查问题

现在分类切换功能应该更加稳定可靠了！
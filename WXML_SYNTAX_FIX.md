# 🔧 WXML语法错误修复

## 问题描述
WXML编译错误：`unexpected token '['.` 在第17行

## 问题原因
在WXML模板中直接使用了JavaScript的数组索引语法：
```xml
{{ (userInfo.real_name || userInfo.nick || '用户')[0] }}
```

WXML不支持复杂的JavaScript表达式，特别是数组索引操作。

## 解决方案

### 1. 将逻辑移到JS中
```javascript
// 在data中添加计算后的值
data: {
  avatarText: '用',
}

// 添加计算方法
getAvatarText(userInfo) {
  if (!userInfo) return '用'
  const name = userInfo.real_name || userInfo.nick || '用户'
  return name.charAt(0)
}
```

### 2. 在WXML中使用简单变量
```xml
<!-- 之前：复杂表达式（错误） -->
<text>{{ (userInfo.real_name || userInfo.nick || '用户')[0] }}</text>

<!-- 现在：简单变量（正确） -->
<text>{{ avatarText }}</text>
```

### 3. 在适当时机更新数据
```javascript
// 在onShow和login方法中更新avatarText
this.setData({
  userInfo: userInfo,
  avatarText: this.getAvatarText(userInfo),
})
```

## WXML语法规则

### ✅ 支持的表达式：
- 简单变量：`{{ name }}`
- 属性访问：`{{ user.name }}`
- 简单运算：`{{ a + b }}`
- 三元运算：`{{ condition ? a : b }}`
- 逻辑运算：`{{ a || b }}`

### ❌ 不支持的表达式：
- 数组索引：`{{ arr[0] }}`
- 函数调用：`{{ func() }}`
- 复杂嵌套：`{{ (a || b)[0] }}`
- 对象方法：`{{ str.charAt(0) }}`

## 最佳实践

### 1. 保持WXML简洁
- 复杂逻辑在JS中处理
- WXML只负责数据展示
- 使用计算属性模式

### 2. 数据预处理
```javascript
// 好的做法：在JS中预处理数据
const processedData = rawData.map(item => ({
  ...item,
  displayName: item.name.charAt(0),
  isActive: item.status === 'active'
}))

// 在WXML中直接使用
{{ item.displayName }}
{{ item.isActive ? 'active' : 'inactive' }}
```

### 3. 响应式更新
- 数据变化时及时更新计算属性
- 确保UI与数据状态同步

## 修复结果

### ✅ 编译成功
- 无WXML语法错误
- 无JavaScript运行时错误

### ✅ 功能正常
- 头像文字正确显示
- 用户信息更新时头像文字同步更新
- 未登录时显示默认"用"字

### ✅ 代码质量
- 逻辑清晰分离
- 易于维护和扩展
- 符合小程序开发规范

现在WXML语法问题已完全解决！
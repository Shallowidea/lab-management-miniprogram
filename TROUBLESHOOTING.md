# 问题排查指南

## 当前问题：注册功能无法正常工作

### 可能的原因和解决方案

#### 1. 云函数未部署或部署失败
**检查方法：**
- 在微信开发者工具中，打开"云开发"控制台
- 查看"云函数"列表，确认 `user` 云函数已部署
- 查看云函数日志，看是否有错误信息

**解决方案：**
```bash
# 在微信开发者工具中右键点击 cloudfunctions/user 文件夹
# 选择"上传并部署：云端安装依赖"
```

#### 2. 云开发环境ID不正确
**检查方法：**
- 在云开发控制台查看环境ID
- 对比 `utils/cloud.js` 中的 `ENV_ID` 是否一致
- 对比 `project.config.json` 中的 `cloudbaseEnv` 是否一致

**当前配置：**
- utils/cloud.js: `cloud1-9gvxmqfa7f7aa517`
- project.config.json: `cloud1-9gvxmqfa7f7aa517`

#### 3. 数据库权限问题
**检查方法：**
- 在云开发控制台的"数据库"中查看权限设置
- 确保 `users` 集合存在且有适当的权限

**解决方案：**
- 在数据库中创建 `users` 集合
- 设置适当的读写权限

#### 4. 网络连接问题
**检查方法：**
- 查看开发者工具的控制台输出
- 查看网络请求是否成功

### 调试步骤

1. **查看控制台日志**
   - 打开微信开发者工具的控制台
   - 点击注册按钮，查看详细的日志输出

2. **检查云函数日志**
   - 在云开发控制台的"云函数"页面
   - 点击 `user` 云函数，查看调用日志

3. **测试云函数连接**
   - 登录页面加载时会自动测试云函数连接
   - 查看控制台的测试结果

### 临时解决方案

如果云函数有问题，可以先使用本地存储模拟用户注册：

```javascript
// 在 submitRegister 方法中添加
const mockUser = {
  _id: 'mock_user_' + Date.now(),
  openid: 'mock_openid',
  nick: userInfo.nickName,
  avatar: userInfo.avatarUrl,
  real_name: realName.trim(),
  phone: (phone || '').trim(),
  department: (department || '').trim(),
  role: 'member',
  join_time: new Date(),
}

// 保存到全局和本地存储
const app = getApp()
app.globalData.userInfo = mockUser
app.globalData.isAdmin = false
wx.setStorageSync('token', mockUser._id)
wx.setStorageSync('userInfo', mockUser)
```

### 联系支持

如果问题仍然存在，请提供：
1. 控制台的完整错误日志
2. 云函数的调用日志
3. 云开发环境的配置截图
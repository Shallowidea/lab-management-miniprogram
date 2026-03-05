# 云函数部署指南

## 问题诊断

当前出现"未知操作"错误，说明：
1. 云函数调用成功（网络连接正常）
2. 但是云函数内部没有找到对应的 `action`
3. 可能是云函数没有重新部署，还是旧版本

## 解决步骤

### 1. 更新现有云函数（推荐）

在微信开发者工具中：

1. **右键点击** `cloudfunctions/user` 文件夹
2. **选择** "上传并部署：覆盖安装" 或 "增量上传：更新文件"
3. **等待** 部署完成（会显示绿色的成功提示）

### 2. 如果出现 "ResourceInUse.FunctionName" 错误

这个错误说明云函数已存在，需要更新而不是创建：

**方法一：使用增量更新**
1. 右键点击 `cloudfunctions/user` 文件夹
2. 选择 "增量上传：更新文件"

**方法二：手动更新**
1. 打开云开发控制台
2. 进入"云函数"页面
3. 找到 `user` 函数，点击进入
4. 点击"函数代码"标签
5. 点击"编辑代码"
6. 复制本地的 `cloudfunctions/user/index.js` 内容
7. 粘贴到在线编辑器中
8. 点击"保存并安装依赖"

**方法三：删除后重新创建**
1. 在云开发控制台删除现有的 `user` 云函数
2. 右键点击本地 `cloudfunctions/user` 文件夹
3. 选择 "上传并部署：云端安装依赖"

### 3. 验证部署

部署完成后：

1. 在云开发控制台的"云函数"页面
2. 点击 `user` 云函数
3. 查看"版本管理"，确认有新的版本
4. 查看"函数代码"，确认包含 `register` 方法和调试日志

### 4. 清除缓存

如果问题仍然存在：

1. 在微信开发者工具中点击"清缓存"
2. 选择"清除全部缓存"
3. 重新编译项目

### 5. 测试注册功能

重新部署后：

1. 重新打开登录页面
2. 填写注册信息
3. 点击注册按钮
4. 查看控制台日志，应该能看到详细的调试信息

## 预期的控制台输出

成功的注册流程应该显示：

```
开始注册，用户信息： {userInfo: {...}, realName: "xxx", ...}
调用云函数注册...
云函数返回结果： {errMsg: "cloud.callFunction:ok", result: {code: 0, data: {...}}}
云函数result详情： {code: 0, data: {...}}
注册成功
```

## 云函数日志

在云开发控制台的云函数页面，点击 `user` 函数，查看"调用日志"，应该能看到：

```
云函数被调用，event: {action: "register", nick: "...", ...}
action: register openid: xxx
register函数被调用，openid: xxx, event: {...}
准备创建用户: {...}
用户创建成功: {...}
```

## 常见问题

### Q: 为什么会出现 "ResourceInUse.FunctionName" 错误？
A: 这说明云函数已经存在，需要更新而不是创建新的。使用"增量上传"或在控制台手动更新代码。

### Q: 更新后仍然显示"未知操作"？
A: 可能需要等待几分钟让更新生效，或者清除缓存后重试。

### Q: 如何确认云函数已经更新？
A: 在云开发控制台查看函数代码，确认包含最新的 `register` 方法和 `console.log` 调试信息。

## 如果仍然有问题

请检查：

1. **云开发环境ID** 是否正确
2. **数据库权限** 是否允许写入
3. **网络连接** 是否稳定
4. **小程序AppID** 是否正确配置

## 临时解决方案

如果云函数仍然有问题，可以暂时使用本地存储：

```javascript
// 在 submitRegister 方法中替换云函数调用
const mockResult = {
  code: 0,
  data: {
    _id: 'mock_' + Date.now(),
    openid: 'mock_openid',
    nick: userInfo.nickName,
    avatar: userInfo.avatarUrl,
    real_name: realName.trim(),
    phone: (phone || '').trim(),
    department: (department || '').trim(),
    role: 'member',
    join_time: new Date(),
  }
}
```
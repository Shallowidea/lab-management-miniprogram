// pages/reagent/add.js
const cloud = require('../../utils/cloud')
const auth = require('../../utils/auth')
const { showToast, showLoading, hideLoading } = require('../../utils/util')

const CATEGORIES = ['枪头/吸头', '离心管', '培养皿/板', '手套', '冻存管', '滤器/滤膜', '其他']
const UNITS = ['瓶', '盒', '支', '包', 'ml', 'μl', 'g', 'mg', '片', '个']

Page({
  data: {
    // 基本信息
    name: '',
    category: '',
    spec: '',
    brand: '',
    catalog_no: '',
    location: '',
    
    // 库存信息
    stock: '',
    unit: '瓶',
    warning_stock: '1',
    
    // 其他信息
    expire_date: '',
    is_hazardous: false,
    note: '',
    pic: '',
    
    // 选择器数据
    categories: CATEGORIES,
    categoryIndex: -1,
    units: UNITS,
    unitIndex: 0,
    
    // 相似试剂选项
    similarReagents: [],
    showSimilar: false,
    
    // 状态
    submitting: false,
    uploading: false,
  },

  onLoad(options) {
    // 检查管理员权限
    if (!auth.isAdmin()) {
      wx.showModal({
        title: '权限不足',
        content: '仅管理员可以录入试剂',
        showCancel: false,
        success: () => {
          wx.navigateBack()
        }
      })
    }
  },

  // 返回上一页
  goBack() {
    wx.navigateBack()
  },

  // 输入事件
  async onNameInput(e) {
    const name = e.detail
    this.setData({ name })
    
    // 当输入超过2个字符时，查询相似试剂
    if (name.length > 2) {
      try {
        const res = await cloud.callFunction('reagent', 'list', {
          keyword: name,
          pageSize: 5
        })
        if (res.data && res.data.length > 0) {
          this.setData({ similarReagents: res.data, showSimilar: true })
        } else {
          this.setData({ similarReagents: [], showSimilar: false })
        }
      } catch (e) {
        console.error('查询相似试剂失败', e)
      }
    } else {
      this.setData({ similarReagents: [], showSimilar: false })
    }
  },
  onSpecInput(e) { this.setData({ spec: e.detail }) },
  onBrandInput(e) { this.setData({ brand: e.detail }) },
  onCatalogInput(e) { this.setData({ catalog_no: e.detail }) },
  onLocationInput(e) { this.setData({ location: e.detail }) },
  onStockInput(e) { this.setData({ stock: e.detail }) },
  onWarningStockInput(e) { this.setData({ warning_stock: e.detail }) },
  onNoteInput(e) { this.setData({ note: e.detail }) },

  // 分类选择
  onCategoryChange(e) {
    const index = e.detail.value
    this.setData({
      categoryIndex: index,
      category: this.data.categories[index]
    })
  },

  // 单位选择
  onUnitChange(e) {
    const index = e.detail.value
    this.setData({
      unitIndex: index,
      unit: this.data.units[index]
    })
  },

  // 日期选择
  onDateChange(e) {
    this.setData({ expire_date: e.detail.value })
  },

  // 危险品开关
  onHazardousChange(e) {
    this.setData({ is_hazardous: e.detail })
  },

  // 上传图片
  async uploadImage() {
    try {
      const res = await wx.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera']
      })
      
      this.setData({ uploading: true })
      showLoading('上传中...')
      
      const filePath = res.tempFilePaths[0]
      const cloudPath = `reagents/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.jpg`
      
      const uploadRes = await cloud.uploadFile(filePath, cloudPath)
      this.setData({ pic: uploadRes })
      showToast('上传成功', 'success')
    } catch (e) {
      console.error(e)
      showToast('上传失败')
    } finally {
      hideLoading()
      this.setData({ uploading: false })
    }
  },

  // 删除图片
  removeImage() {
    this.setData({ pic: '' })
  },

  // 提交表单
  async submit() {
    const { name, category, stock, unit, warning_stock } = this.data
    
    // 基本验证
    if (!name.trim()) {
      showToast('请输入试剂名称')
      return
    }
    if (!category) {
      showToast('请选择分类')
      return
    }
    if (!stock || isNaN(stock) || Number(stock) < 0) {
      showToast('请输入正确的库存数量')
      return
    }
    if (!warning_stock || isNaN(warning_stock) || Number(warning_stock) < 0) {
      showToast('请输入正确的预警库存')
      return
    }

    this.setData({ submitting: true })
    showLoading('保存中...')

    try {
      const res = await cloud.callFunction('reagent', 'add', {
        name: name.trim(),
        category,
        spec: this.data.spec.trim(),
        brand: this.data.brand.trim(),
        catalog_no: this.data.catalog_no.trim(),
        location: this.data.location.trim(),
        stock: Number(stock),
        unit,
        warning_stock: Number(warning_stock),
        expire_date: this.data.expire_date,
        is_hazardous: this.data.is_hazardous,
        pic: this.data.pic,
        note: this.data.note.trim(),
      })

      if (res.code === 0) {
        showToast('添加成功', 'success')
        setTimeout(() => {
          wx.navigateBack()
        }, 1500)
      } else {
        showToast(res.msg || '添加失败')
      }
    } catch (e) {
      console.error(e)
      showToast('网络错误，请重试')
    } finally {
      hideLoading()
      this.setData({ submitting: false })
    }
  },

  // 选择相似试剂
  selectSimilarReagent(e) {
    const reagent = e.currentTarget.dataset.reagent
    const categoryIndex = this.data.categories.indexOf(reagent.category)
    const unitIndex = this.data.units.indexOf(reagent.unit)
    
    this.setData({
      name: reagent.name,
      category: reagent.category,
      categoryIndex: categoryIndex >= 0 ? categoryIndex : -1,
      spec: reagent.spec,
      brand: reagent.brand,
      catalog_no: reagent.catalog_no,
      location: reagent.location,
      unit: reagent.unit,
      unitIndex: unitIndex >= 0 ? unitIndex : 0,
      warning_stock: reagent.warning_stock.toString(),
      is_hazardous: reagent.is_hazardous || false,
      note: reagent.note || '',
      similarReagents: [],
      showSimilar: false
    })
  },

  // 关闭相似试剂弹窗
  closeSimilarPopup() {
    this.setData({ showSimilar: false })
  },

  // 重置表单
  reset() {
    wx.showModal({
      title: '确认重置',
      content: '确定清空所有输入内容吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({
            name: '', category: '', spec: '', brand: '', catalog_no: '', location: '',
            stock: '', unit: '瓶', warning_stock: '1', expire_date: '',
            is_hazardous: false, note: '', pic: '',
            categoryIndex: -1, unitIndex: 0,
            similarReagents: [],
            showSimilar: false,
          })
        }
      }
    })
  },
})
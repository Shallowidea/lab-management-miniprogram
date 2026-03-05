// pages/admin/stock.js - 新增试剂 / 编辑试剂 / 入库 / 库存调整
const cloud = require('../../utils/cloud')
const { showToast, showLoading, hideLoading } = require('../../utils/util')

const CATEGORIES = ['抗体', '引物', '培养基', '耗材', '试剂盒', '酶', '化学品', '其他']
const UNITS = ['瓶', '盒', '支', 'μg', 'mg', 'g', 'mL', 'μL', 'L', '片', '个', '套']

Page({
  data: {
    mode: 'add',     // add | edit | in | adjust
    reagentId: null,
    reagent: null,

    // 表单（新增/编辑）
    form: {
      name: '', category: '耗材', spec: '', brand: '',
      catalog_no: '', location: '', stock: 0,
      unit: '瓶', warning_stock: 1,
      expire_date: '', is_hazardous: false, note: '',
      pic: '',
    },
    categories: CATEGORIES,
    units: UNITS,
    showCategoryPicker: false,
    showUnitPicker: false,

    // 入库/调整
    inQty: 1,
    adjustStock: 0,
    stockNote: '',

    // 图片上传
    uploading: false,

    submitting: false,
  },

  async onLoad(options) {
    const mode = options.mode || 'add'
    const id = options.id
    this.setData({ mode, reagentId: id || null })

    const titleMap = { add: '新增试剂', edit: '编辑试剂', in: '入库', adjust: '调整库存' }
    wx.setNavigationBarTitle({ title: titleMap[mode] || '管理' })

    if (id && (mode === 'edit' || mode === 'in' || mode === 'adjust')) {
      await this.loadReagent(id)
    }
  },

  async loadReagent(id) {
    showLoading()
    try {
      const res = await cloud.callFunction('reagent', 'detail', { id })
      if (res.code === 0) {
        this.setData({
          reagent: res.data,
          form: { ...res.data },
          adjustStock: res.data.stock,
        })
      }
    } catch (e) { showToast('加载失败') }
    finally { hideLoading() }
  },

  // 表单输入
  onInput(e) {
    const { field } = e.currentTarget.dataset
    const form = { ...this.data.form, [field]: e.detail.value || e.detail }
    this.setData({ form })
  },

  onHazardousChange(e) {
    this.setData({ form: { ...this.data.form, is_hazardous: e.detail } })
  },

  // 分类选择
  openCategoryPicker() { this.setData({ showCategoryPicker: true }) },
  onCategoryConfirm(e) {
    this.setData({
      form: { ...this.data.form, category: e.detail.value },
      showCategoryPicker: false,
    })
  },
  onCategoryCancel() { this.setData({ showCategoryPicker: false }) },

  // 单位选择
  openUnitPicker() { this.setData({ showUnitPicker: true }) },
  onUnitConfirm(e) {
    this.setData({
      form: { ...this.data.form, unit: e.detail.value },
      showUnitPicker: false,
    })
  },
  onUnitCancel() { this.setData({ showUnitPicker: false }) },

  // 入库数量
  onInQtyChange(e) { this.setData({ inQty: e.detail }) },
  onAdjustChange(e) { this.setData({ adjustStock: e.detail.value }) },
  onStockNoteInput(e) { this.setData({ stockNote: e.detail.value }) },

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
      this.setData({ form: { ...this.data.form, pic: uploadRes } })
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
    this.setData({ form: { ...this.data.form, pic: '' } })
  },

  // 提交
  async submit() {
    const { mode, form, inQty, adjustStock, stockNote, reagentId } = this.data
    this.setData({ submitting: true })
    showLoading('提交中...')

    try {
      let res
      if (mode === 'add') {
        if (!form.name) { showToast('请填写试剂名称'); return }
        res = await cloud.callFunction('reagent', 'add', { ...form, stock: Number(form.stock) })
      } else if (mode === 'edit') {
        res = await cloud.callFunction('reagent', 'update', { id: reagentId, ...form })
      } else if (mode === 'in') {
        res = await cloud.callFunction('stock', 'in', { reagent_id: reagentId, qty: inQty, note: stockNote })
      } else if (mode === 'adjust') {
        res = await cloud.callFunction('stock', 'adjust', { reagent_id: reagentId, new_stock: Number(adjustStock), note: stockNote })
      }

      if (res && res.code === 0) {
        showToast('操作成功', 'success')
        setTimeout(() => wx.navigateBack(), 1000)
      } else {
        showToast(res?.msg || '操作失败')
      }
    } catch (e) {
      showToast('网络错误')
    } finally {
      hideLoading()
      this.setData({ submitting: false })
    }
  },
})

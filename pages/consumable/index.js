// pages/reagent/index.js
const cloud = require('../../utils/cloud')
const { showToast } = require('../../utils/util')

const DEFAULT_CATEGORIES = ['全部', '枪头/吸头', '离心管', '培养皿/板', '手套', '冻存管', '滤器/滤膜', '其他']

Page({
  data: {
    categories: DEFAULT_CATEGORIES,
    currentCategoryIndex: 0,
    keyword: '',
    reagentList: [],
    loading: false,
    page: 1,
    hasMore: true,
    cartList: [],
    cartCount: 0,
    isAdmin: false,

    // SKU 弹窗
    showSku: false,
    skuReagent: null,
    skuQty: 1,
  },

  onLoad() {
    // 确保分类索引有效
    if (this.data.currentCategoryIndex === undefined || this.data.currentCategoryIndex < 0) {
      this.setData({ currentCategoryIndex: 0 })
    }
    this.loadReagents()
  },

  onShow() {
    const app = getApp()
    const cart = wx.getStorageSync('cartList') || []
    this.setData({ 
      cartList: cart, 
      cartCount: cart.length,
      isAdmin: app.globalData.isAdmin 
    })
    app.refreshCartBadge()
  },

  // 加载试剂列表
  async loadReagents(reset = true) {
    if (this.data.loading) return
    this.setData({ loading: true })

    const page = reset ? 1 : this.data.page
    const category = this.data.categories[this.data.currentCategoryIndex]

    try {
      // 优化：使用缓存键，避免重复请求相同数据
      const cacheKey = `reagent_${category}_${this.data.keyword}_${page}`
      const cachedData = wx.getStorageSync(cacheKey)
      
      let res
      if (cachedData && !reset) {
        // 使用缓存数据
        res = cachedData
      } else {
        // 发起请求
        res = await cloud.callFunction('reagent', 'list', {
          type: 'consumable', // 只获取耗材
          category: category === '全部' ? 'all' : category,
          keyword: this.data.keyword,
          page,
          pageSize: 20,
        })
        // 缓存数据，有效期5分钟
        if (res.code === 0) {
          wx.setStorageSync(cacheKey, res)
          // 设置缓存过期时间
          wx.setStorageSync(`${cacheKey}_expire`, Date.now() + 5 * 60 * 1000)
        }
      }

      const newList = res.data || []
      const reagentList = reset ? newList : [...this.data.reagentList, ...newList]

      this.setData({
        reagentList,
        page: page + 1,
        hasMore: newList.length === 20,
      })
    } catch (e) {
      showToast('加载失败，请重试')
    } finally {
      this.setData({ loading: false })
    }
  },

  // 切换分类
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
    
    console.log('切换到分类索引:', index, '分类名称:', this.data.categories[index])
    this.setData({ currentCategoryIndex: index, keyword: '' })
    this.loadReagents()
  },

  // 搜索
  onSearch(e) {
    const keyword = e.detail || ''
    console.log('搜索关键词:', keyword)
    this.setData({ keyword: keyword })
    // 搜索时不改变分类索引，保持当前分类
    this.loadReagents()
  },
  
  onSearchClear() {
    console.log('清空搜索')
    this.setData({ keyword: '' })
    this.loadReagents()
  },

  // 触底加载更多
  onReachBottom() {
    if (this.data.hasMore) this.loadReagents(false)
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadReagents().then(() => wx.stopPullDownRefresh())
  },

  // 点击试剂卡片 → 进详情
  goDetail(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/pages/reagent/detail?id=${id}` })
  },

  // 点击"加入清单"按钮 → 弹出数量选择
  showAddCart(e) {
    const { item } = e.currentTarget.dataset
    if (item.stock <= 0) { showToast('该试剂库存已耗尽'); return }
    this.setData({ showSku: true, skuReagent: item, skuQty: 1 })
  },

  onSkuClose() {
    this.setData({ showSku: false, skuReagent: null })
  },

  onQtyChange(e) {
    this.setData({ skuQty: e.detail })
  },

  // 确认加入清单
  confirmAddCart() {
    const { skuReagent, skuQty, cartList } = this.data
    if (skuQty <= 0) { showToast('数量不能为0'); return }
    if (skuQty > skuReagent.stock) { showToast(`最多可申请 ${skuReagent.stock} ${skuReagent.unit}`); return }

    const existing = cartList.findIndex(c => c.reagent_id === skuReagent._id)
    let newCart = [...cartList]
    if (existing >= 0) {
      const totalQty = newCart[existing].qty + skuQty
      if (totalQty > skuReagent.stock) { showToast(`总申请量不能超过库存 ${skuReagent.stock} ${skuReagent.unit}`); return }
      newCart[existing].qty = totalQty
    } else {
      newCart.push({
        reagent_id: skuReagent._id,
        reagent_name: skuReagent.name,
        spec: skuReagent.spec,
        unit: skuReagent.unit,
        qty: skuQty,
        stock: skuReagent.stock,
      })
    }

    getApp().updateCart(newCart)
    this.setData({ cartList: newCart, cartCount: newCart.length, showSku: false })
    showToast('已加入申请清单', 'success')
  },

  // 跳转申请清单
  goCart() {
    wx.navigateTo({ url: '/pages/apply/index' })
  },

  // 跳转录入页面（管理员）
  goAdd() {
    wx.navigateTo({ url: '/pages/reagent/add' })
  },

  // 图片加载失败处理
  onImageError(e) {
    const { index } = e.currentTarget.dataset
    console.log('图片加载失败，索引:', index)
    
    if (index !== undefined && this.data.reagentList[index]) {
      const reagentList = [...this.data.reagentList]
      reagentList[index].imageError = true
      this.setData({ reagentList })
    }
  },
})

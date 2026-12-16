/**
 * 与后端 VO / DTO 对齐的 TypeScript 类型。
 *
 * 后端统一响应外壳 Result 已在 request.ts 中剥离，这里定义的都是 data 部分。
 */

// ==================== 通用 ====================

export interface PageResult<T> {
  total: number
  pages: number
  current: number
  size: number
  records: T[]
}

export interface PageQuery {
  pageNum?: number
  pageSize?: number
  sortField?: string
  asc?: boolean
}

// ==================== 认证 ====================

export interface UserInfo {
  id: number
  username: string
  nickname: string
  avatar?: string
  phone?: string
  email?: string
  gender?: number
  lastLoginTime?: string
  roles: string[]
  permissions: string[]
}

export interface LoginResult {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  user: UserInfo
}

export interface RouteMeta {
  title: string
  icon?: string
  hidden?: boolean
  sort?: number
}

export interface RouteNode {
  path: string
  name: string
  component: string
  redirect?: string
  meta: RouteMeta
  children?: RouteNode[]
}

// ==================== 分类 / 商品 ====================

export interface Category {
  id: number
  parentId: number
  name: string
  level: number
  sort: number
  icon?: string
  status: number
  createTime?: string
  children?: Category[]
}

export interface CategorySaveDTO {
  parentId: number
  name: string
  level?: number
  sort?: number
  icon?: string
  status?: number
}

export interface Sku {
  id: number
  spuId: number
  skuName: string
  spec?: string
  price: number
  stock: number
  sales: number
  image?: string
  status: number
}

export interface Spu {
  id: number
  categoryId: number
  name: string
  subtitle?: string
  mainImage?: string
  price: number
  sales: number
  status: number
  createTime?: string
}

export interface SpuDetail extends Spu {
  categoryName?: string
  images?: string
  detail?: string
  updateTime?: string
  skuList: Sku[]
}

export interface SkuSaveDTO {
  id?: number
  skuName: string
  spec?: string
  price: number
  stock: number
  image?: string
  status?: number
}

export interface SpuSaveDTO {
  categoryId: number
  name: string
  subtitle?: string
  mainImage?: string
  images?: string
  detail?: string
  status?: number
  skuList: SkuSaveDTO[]
}

// ==================== 购物车 ====================

export interface CartItem {
  id: number
  skuId: number
  spuId: number
  spuName: string
  skuName: string
  spec?: string
  image?: string
  price: number
  quantity: number
  selected: number
  stock: number
  subtotal: number
  available: boolean
  unavailableReason?: string
}

export interface Cart {
  items: CartItem[]
  itemCount: number
  totalQuantity: number
  selectedQuantity: number
  selectedAmount: number
  hasUnavailable: boolean
}

// ==================== 地址 ====================

export interface Address {
  id: number
  receiverName: string
  receiverPhone: string
  province: string
  city: string
  district: string
  detailAddress: string
  fullAddress: string
  isDefault: number
  createTime?: string
}

export interface AddressSaveDTO {
  receiverName: string
  receiverPhone: string
  province: string
  city: string
  district: string
  detailAddress: string
  isDefault?: number
}

// ==================== 订单 ====================

export interface OrderItem {
  id: number
  orderId: number
  orderNo: string
  spuId: number
  skuId: number
  spuName: string
  skuName: string
  skuSpec?: string
  productImage?: string
  price: number
  quantity: number
  totalAmount: number
}

export interface Order {
  id: number
  orderNo: string
  userId: number
  totalAmount: number
  discountAmount: number
  freightAmount: number
  payAmount: number
  payType?: number
  status: number
  statusDesc: string
  receiverName: string
  receiverPhone: string
  receiverAddress: string
  remark?: string
  payTime?: string
  deliveryTime?: string
  finishTime?: string
  cancelTime?: string
  closeTime?: string
  createTime: string
  totalQuantity: number
  items: OrderItem[]
  canPay: boolean
  canCancel: boolean
  canDeliver: boolean
  canFinish: boolean
}

export interface OrderPreview {
  items: OrderItem[]
  receiverName: string
  receiverPhone: string
  receiverAddress: string
  totalAmount: number
  freightAmount: number
  discountAmount: number
  payAmount: number
  totalQuantity: number
}

export interface OrderSubmitDTO {
  source: 1 | 2
  addressId: number
  skuId?: number
  quantity?: number
  payType?: number
  remark?: string
}

// ==================== 客服 ====================

export interface ChatConversation {
  id: number
  userId: number
  agentId?: number
  status: number
  statusDesc: string
  lastMessage?: string
  lastMessageTime?: string
  userUnread: number
  agentUnread: number
  createTime?: string
  updateTime?: string
}

export interface ChatMessage {
  id: number
  conversationId: number
  senderType: number
  senderTypeDesc: string
  senderId: number
  content: string
  contentType: number
  clientMsgId?: string
  readFlag: number
  createTime: string
}

/** WebSocket 上下行帧 */
export interface ChatFrame {
  type: 'CHAT' | 'ACK' | 'SYSTEM' | 'NOTIFY' | 'ERROR' | 'PING' | 'PONG' | 'READ'
  conversationId?: number | string
  content?: string
  clientMsgId?: string
  messageId?: string
  message?: ChatMessage
}

// ==================== 系统管理 ====================

export interface SysUser {
  id: number
  username: string
  nickname: string
  avatar?: string
  phone?: string
  email?: string
  gender?: number
  status: number
  lastLoginTime?: string
  createTime?: string
  roleIds: number[]
  roleNames: string[]
}

export interface SysUserSaveDTO {
  username?: string
  password?: string
  nickname: string
  avatar?: string
  phone?: string
  email?: string
  gender?: number
  status?: number
  roleIds?: number[]
}

export interface SysRole {
  id: number
  roleName: string
  roleCode: string
  description?: string
  status: number
  createTime?: string
  menuIds?: number[]
  permIds?: number[]
}

export interface SysRoleSaveDTO {
  roleName: string
  roleCode: string
  description?: string
  status?: number
}

export interface SysMenu {
  id: number
  parentId: number
  name: string
  menuType: number
  path: string
  component?: string
  icon?: string
  sort: number
  visible: number
  status: number
  children?: SysMenu[]
}

export interface SysMenuSaveDTO {
  parentId: number
  name: string
  menuType: number
  path: string
  component?: string
  icon?: string
  sort?: number
  visible?: number
  status?: number
}

export interface SysPermission {
  id: number
  name: string
  perms: string
  type: number
  module?: string
  description?: string
  status: number
  createTime?: string
}

export interface SysPermissionSaveDTO {
  name: string
  perms: string
  type: number
  module?: string
  description?: string
  status?: number
}

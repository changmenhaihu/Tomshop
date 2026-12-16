/** 金额格式化：后端用 BigDecimal，JSON 里是数字；统一保留两位小数。 */
export function money(value?: number | string | null): string {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num.toFixed(2) : '0.00'
}

/** 时间格式化：后端返回 LocalDateTime 的 ISO 字符串，这里截到分钟。 */
export function dateTime(value?: string | null): string {
  if (!value) return '-'
  return value.replace('T', ' ').slice(0, 19)
}

export function dateOnly(value?: string | null): string {
  if (!value) return '-'
  return value.slice(0, 10)
}

/** 订单状态 → 展示文案与标签类型 */
export const ORDER_STATUS: Record<number, { text: string; type: 'info' | 'warning' | 'primary' | 'success' | 'danger' }> = {
  10: { text: '待支付', type: 'warning' },
  20: { text: '已支付', type: 'primary' },
  30: { text: '已发货', type: 'primary' },
  40: { text: '已完成', type: 'success' },
  50: { text: '已取消', type: 'info' },
  60: { text: '已关闭', type: 'info' },
}

export function orderStatusText(status?: number): string {
  return ORDER_STATUS[status ?? -1]?.text || '未知'
}

export function orderStatusType(status?: number) {
  return ORDER_STATUS[status ?? -1]?.type || 'info'
}

export const PAY_TYPE_TEXT: Record<number, string> = {
  1: '支付宝',
  2: '微信',
  3: '银行卡',
}

export function payTypeText(payType?: number): string {
  return payType ? PAY_TYPE_TEXT[payType] || '未知' : '-'
}

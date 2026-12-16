/**
 * 数据库里菜单 icon 存的是小写短名（setting / shopping / message ...），
 * 这里映射到 Element Plus 图标组件名。找不到时统一退化为 Menu，避免渲染空白。
 */
const ICON_MAP: Record<string, string> = {
  setting: 'Setting',
  user: 'User',
  peoples: 'UserFilled',
  tree: 'Share',
  lock: 'Lock',
  shopping: 'ShoppingCart',
  list: 'List',
  menu: 'Menu',
  form: 'Tickets',
  documentation: 'Document',
  message: 'Message',
  chat: 'ChatDotRound',
  home: 'HomeFilled',
  cart: 'ShoppingCart',
  order: 'Tickets',
}

export function resolveIcon(icon?: string): string {
  if (!icon) return 'Menu'
  return ICON_MAP[icon] || icon.charAt(0).toUpperCase() + icon.slice(1)
}

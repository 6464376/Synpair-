/**
 * 背景历史记录（图片/视频）的纯函数工具。
 * 记录统一存在 LX.AppSetting['theme.bgHistory']，格式 { name, path, kind }。
 * 两个背景设置面板（全局主题背景、全屏歌词背景）共用这一套逻辑。
 */

/** 按 path 去重后把新记录放到最前，返回新数组（不改原数组） */
export const addBgHistory = (list: LX.BgHistoryItem[], item: LX.BgHistoryItem): LX.BgHistoryItem[] => {
  const rest = list.filter(i => i.path !== item.path)
  return [item, ...rest]
}

/** 按 path 删除一条记录 */
export const removeBgHistory = (list: LX.BgHistoryItem[], path: string): LX.BgHistoryItem[] =>
  list.filter(i => i.path !== path)

/** 按 path 重命名一条记录 */
export const renameBgHistory = (list: LX.BgHistoryItem[], path: string, name: string): LX.BgHistoryItem[] =>
  list.map(i => (i.path === path ? { ...i, name } : i))

/** 自动生成不重复的名称：「图片背景 1」「视频背景 2」… */
export const makeBgHistoryName = (list: LX.BgHistoryItem[], kind: 'image' | 'video'): string => {
  const prefix = kind === 'video' ? '视频背景' : '图片背景'
  const names = new Set(list.map(i => i.name))
  let n = list.length + 1
  let name = `${prefix} ${n}`
  while (names.has(name)) {
    n++
    name = `${prefix} ${n}`
  }
  return name
}

/**
 * 首页左右滑动切页的临时锁
 *
 * - 设置页、搜索页本身不允许滑动进入/离开（见 Main.tsx）
 * - 当二级界面（资料库歌单详情、分类抽屉）打开时，也要锁住，
 *   否则一划就把整页切走，用户会觉得“窗口逻辑混乱”。
 */
let locked = false
const listeners = new Set<(locked: boolean) => void>()

export const getHomePagerLock = () => locked

export const setHomePagerLock = (value: boolean) => {
  if (locked === value) return
  locked = value
  listeners.forEach(fn => { fn(value) })
}

export const subscribeHomePagerLock = (fn: (locked: boolean) => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

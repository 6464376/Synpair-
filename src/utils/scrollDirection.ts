/**
 * 主页悬浮条（播放条 + Dock）随滚动方向自动收起/展开的上报工具。
 *
 * 各列表页在 onScroll 里调用 reportScroll(y)，内部做方向判断 + 阈值消抖，
 * 只在方向真正翻转且位移足够时才通过 global.app_event.scrollDirection 上报，
 * 避免高频滚动时反复触发动画。
 *
 * 阈值刻意做成「不对称」的：
 *  - 往下滚：只要求 10px，手指一推就收起，跟手；
 *  - 往上滑：要累计 56px 才展开。以前两边都是 8px，滑到底部后手指刚往回带一点，
 *    悬浮条立刻弹回来，感觉「太灵敏」，也老是挡住刚滚到底的内容。
 *    现在必须先明确地往回滑一小段，它才展开。
 */

/** 往下滚的触发位移（px）：跟手，但不至于手指抖一下就收 */
const COLLAPSE_DELTA = 10
/** 往上滑的触发位移（px）：累计到这么多才展开，避免底部误触 */
const EXPAND_DELTA = 56

let lastY = 0
/** 当前悬浮条状态：expand = 展开，collapse = 收起 */
let lastState: 'expand' | 'collapse' = 'expand'
/** 单向位移累计，方向一变就清零 */
let downAccum = 0
let upAccum = 0
/** 切页后第一次上报只用来对位，不触发动作（否则跳到已滚动过的页面会立刻收起） */
let primed = false

export const reportScroll = (y: number) => {
  if (!primed) {
    primed = true
    lastY = y
    return
  }

  const delta = y - lastY
  lastY = y

  // 回到顶部：无条件展开，不要求任何位移
  if (y <= 0) {
    downAccum = 0
    upAccum = 0
    if (lastState !== 'expand') {
      lastState = 'expand'
      global.app_event.scrollDirection('down')
    }
    return
  }

  if (delta > 0) {
    // 内容继续往下滚 → 收起
    upAccum = 0
    downAccum += delta
    if (downAccum < COLLAPSE_DELTA) return
    downAccum = 0
    if (lastState === 'collapse') return
    lastState = 'collapse'
    global.app_event.scrollDirection('up')
    return
  }

  if (delta < 0) {
    // 往回滑 → 累计够 EXPAND_DELTA 才展开
    downAccum = 0
    upAccum -= delta
    if (upAccum < EXPAND_DELTA) return
    upAccum = 0
    if (lastState === 'expand') return
    lastState = 'expand'
    global.app_event.scrollDirection('down')
  }
}

/** 切页/重置时调用，清掉记忆的滚动位置，避免跨页误判方向 */
export const resetScrollDirection = () => {
  lastY = 0
  lastState = 'expand'
  downAccum = 0
  upAccum = 0
  primed = false
}

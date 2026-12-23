/**
 * 全屏歌词「返回保护锁」
 *
 * 全屏歌词是用 RN 原生 <Modal>（独立窗口）实现的，关闭瞬间（淡出动画期间）
 * 点击 / 返回键事件可能穿透到底层播放详情页，恰好命中同坐标的 Header 返回按钮，
 * 把播放详情页误 pop 掉（componentIds.playDetail 被清空，后续返回全部失败、界面卡死）。
 *
 * 之前用「关闭锁 + requestAnimationFrame + 80ms 延迟」只能降低概率，无法根治（真机上
 * 时序不定）。这里改用模块级标记，在全屏歌词打开期间以及关闭后的一小段窗口内，
 * 屏蔽底层播放页的返回动作（硬件返回键 + Header 返回按钮），从根源上吞掉穿透事件。
 */

let active = false
let closingUntil = 0

/** 全屏歌词打开/关闭状态（打开期间一直屏蔽底层返回） */
export const setFullscreenLyricActive = (value: boolean) => {
  active = value
}

/** 关闭瞬间调用：再续一段屏蔽窗口（默认 400ms），吞掉穿透过来的点击/返回 */
export const markFullscreenLyricClosing = (durationMs = 400) => {
  closingUntil = Date.now() + durationMs
}

/** 当前是否应屏蔽底层播放页的返回动作 */
export const isFullscreenLyricBlockingBack = (): boolean =>
  active || Date.now() < closingUntil

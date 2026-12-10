import { AppState, type AppStateStatus } from 'react-native'
import { log, isLogEnabled } from '@/utils/log'

/**
 * 流畅度监控
 *
 * 之前的问题：单帧超过 180ms 就记一条「卡顿」，阈值太敏感。RN 的 JS 线程
 * 偶发一次 GC、图片解码、手势命中、布局重排，单帧跑到 200~600ms 是正常波动，
 * 并不代表真的卡顿，于是日志里被「界面卡顿 196ms / 242ms / 383ms…」刷屏，
 * 用户每次导出都能看到一堆没意义的 WARN。
 *
 * 现在改成「持续掉帧」才报警：
 * - 单帧尖峰一律忽略（不落日志）；
 * - 只有「连续 N 帧都超阈值」才说明真的卡了，记一条，且带节流；
 * - 30 秒窗口平均帧率过低仍会记录（这个是兜底，阈值也放宽）。
 *
 * 这样既保留了捕捉真卡顿的能力，又不再被偶发单帧误报刷屏。
 */

// 单帧慢帧阈值（ms）：超过它才算「慢帧」，但单次不算数
const SLOW_FRAME = 200
// 连续慢帧达到这个次数才判定为卡顿
const SLOW_FRAMES_TO_REPORT = 4
// 卡顿日志的最小间隔（ms），避免同一段卡顿被反复记录
const SLOW_LOG_GAP = 8000
// 帧率结算窗口
const WINDOW = 30000
// 平均帧率低于这个值才记录（放宽，从 45 降到 40）
const LOW_FPS = 40

let started = false
let running = false
let rafId = 0
let lastTs = 0
let frames = 0
let windowStart = 0
let lastSlowAt = 0
let slowStreak = 0
let lastSwitchAt = 0
let switchTimer: ReturnType<typeof setTimeout> | null = null

const tick = (ts: number) => {
  if (!running) return
  if (lastTs) {
    const delta = ts - lastTs
    frames += 1
    // 慢帧计数：连续慢帧才判定卡顿；一旦恢复快帧就清零
    if (delta > SLOW_FRAME) {
      slowStreak += 1
      if (slowStreak >= SLOW_FRAMES_TO_REPORT && Date.now() - lastSlowAt > SLOW_LOG_GAP) {
        lastSlowAt = Date.now()
        log.perfWarn(`界面卡顿 ${Math.round(delta)}ms（连续 ${slowStreak} 帧）`)
      }
    } else {
      slowStreak = 0
    }
  }
  lastTs = ts

  const now = Date.now()
  if (now - windowStart >= WINDOW) {
    const fps = Math.round(frames / ((now - windowStart) / 1000))
    if (frames > 20 && fps < LOW_FPS) log.perfWarn(`近 30 秒平均帧率只有 ${fps}fps`)
    frames = 0
    windowStart = now
  }
  rafId = requestAnimationFrame(tick)
}

const start = () => {
  if (running) return
  running = true
  lastTs = 0
  frames = 0
  slowStreak = 0
  windowStart = Date.now()
  rafId = requestAnimationFrame(tick)
}

const stop = () => {
  running = false
  if (rafId) cancelAnimationFrame(rafId)
  rafId = 0
  slowStreak = 0
}

export const initPerfMonitor = () => {
  if (started) return
  started = true

  AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active') {
      if (isLogEnabled()) start()
    } else stop()
  })

  if (AppState.currentState === 'active' && isLogEnabled()) start()
}

/** 页面切换耗时：调用 startSwitch 后再调用 endSwitch(名) */
export const startSwitch = () => {
  lastSwitchAt = Date.now()
  if (switchTimer) clearTimeout(switchTimer)
  switchTimer = setTimeout(() => { switchTimer = null }, 3000)
}

export const endSwitch = (name: string) => {
  if (!lastSwitchAt || !switchTimer) return
  clearTimeout(switchTimer)
  switchTimer = null
  const cost = Date.now() - lastSwitchAt
  lastSwitchAt = 0
  if (cost > 400) log.perfWarn(`切换到「${name}」耗时 ${cost}ms`)
}

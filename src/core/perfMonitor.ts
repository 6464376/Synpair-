import { AppState, type AppStateStatus } from 'react-native'
import { log, isLogEnabled } from '@/utils/log'

/**
 * 流畅度监控
 * - 盯 rAF 间隔，单帧超过 180ms 记一条「卡顿」（阈值放宽，更容易捕捉到掉帧）
 * - 每 30 秒结算一次平均帧率，低于 45fps 才记录（避免刷屏）
 * - 退到后台时停掉循环，不白耗电
 */

const SLOW_FRAME = 180
const SLOW_LOG_GAP = 4000
const WINDOW = 30000
const LOW_FPS = 45

let started = false
let running = false
let rafId = 0
let lastTs = 0
let frames = 0
let windowStart = 0
let lastSlowAt = 0
let lastSwitchAt = 0
let switchTimer: ReturnType<typeof setTimeout> | null = null

const tick = (ts: number) => {
  if (!running) return
  if (lastTs) {
    const delta = ts - lastTs
    frames += 1
    if (delta > SLOW_FRAME && Date.now() - lastSlowAt > SLOW_LOG_GAP) {
      lastSlowAt = Date.now()
      log.perfWarn(`界面卡顿 ${Math.round(delta)}ms`)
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
  windowStart = Date.now()
  rafId = requestAnimationFrame(tick)
}

const stop = () => {
  running = false
  if (rafId) cancelAnimationFrame(rafId)
  rafId = 0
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

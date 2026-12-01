import { setJSExceptionHandler, setNativeExceptionHandler } from 'react-native-exception-handler'
import { log } from '@/utils/log'
import { toast } from './tools'

/**
 * Synpair 全局异常处理
 * - 不再弹出「应用出 bug 了，请到 GitHub 反馈」的阻断式弹窗
 * - 只给一句轻提示，错误详情写入日志（设置-其他-错误日志 可查）
 * - 页面级异常优先由 ErrorBoundary 兜住，不会走到这里
 *
 * 覆盖三类错误来源，确保「软件错误」都进日志：
 * 1. JS 未捕获异常（setJSExceptionHandler）
 * 2. 原生异常（setNativeExceptionHandler）
 * 3. console.error / console.warn 重定向（代码里大量 console.error 原先不进日志）
 * 4. 未处理的 Promise rejection（异步错误原先静默丢失）
 */

const errorHandler = (e: Error, isFatal: boolean) => {
  toast('刚才那一步出了点问题，已记录，可以继续使用')
  // 走 crash 通道：立刻落盘 + 留崩溃标记，闪退后下次启动会自动导出
  const detail = `[${isFatal ? 'Fatal' : 'NonFatal'}] ${e?.name ?? ''} ${e?.message ?? ''}\n${e?.stack ?? ''}`
  if (isFatal) log.fatal(detail)
  else log.crash(detail)
}

/** 把 console.error / console.warn 重定向到日志，让散落各处的错误也能被记录 */
const installConsoleRedirect = () => {
  const originalError = console.error.bind(console)
  const originalWarn = console.warn.bind(console)

  console.error = (...args: any[]) => {
    try {
      const msg = args.map(a => (a instanceof Error ? `${a.name}: ${a.message}\n${a.stack ?? ''}` : typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')
      if (msg && !msg.startsWith('%c')) log.error(msg)
    } catch {}
    originalError(...args)
  }

  console.warn = (...args: any[]) => {
    try {
      const msg = args.map(a => (a instanceof Error ? `${a.name}: ${a.message}` : typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')
      if (msg && !msg.startsWith('%c')) log.warn(msg)
    } catch {}
    originalWarn(...args)
  }
}

/** 捕获未处理的 Promise rejection（异步错误）
 *
 * 注意：RN 的 JS 运行时没有浏览器的 window / unhandledrejection 事件，
 * 原来只挂 addEventListener 等于没挂（Reanimated、网络请求这些异步错误照旧查无此单）。
 * 这里改用 promise 包自带的 rejection-tracking，它挂在 Promise 实现本身上，
 * Hermes / JSC 都能收到；两条路都留着，哪个能用走哪个。
 */
const installRejectionHandler = () => {
  const g: any = typeof globalThis !== 'undefined' ? globalThis : global
  if (g && typeof g.addEventListener === 'function') {
    try {
      g.addEventListener('unhandledrejection', (event: any) => {
        const reason = event?.reason
        if (!reason) return
        const msg = reason instanceof Error
          ? `${reason.name}: ${reason.message}\n${reason.stack ?? ''}`
          : `Unhandled Promise Rejection: ${String(reason)}`
        log.error(`[UnhandledRejection] ${msg}`)
      })
    } catch {}
  }

  // RN 里真正生效的通道
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const tracking = require('promise/setimmediate/rejection-tracking')
    tracking.enable({
      allRejections: true,
      onUnhandled: (_id: number, error: any) => {
        const msg = error instanceof Error
          ? `${error.name}: ${error.message}\n${error.stack ?? ''}`
          : `Unhandled Promise Rejection: ${String(error)}`
        log.error(`[UnhandledRejection] ${msg}`)
      },
      onHandled: () => {},
    })
  } catch {
    // promise 包不在时静默跳过，不影响启动
  }
}

/**
 * 补一层 ErrorUtils 全局兜底。
 * react-native-exception-handler 会接管 ErrorUtils，但某些第三方库（或热重载后）
 * 会把自己的 handler 装回去，导致之后的致命错误不再进日志。这里链式保留原 handler，
 * 只做「记录」，不改变原有崩溃行为。
 */
const installGlobalErrorBackup = () => {
  const g: any = typeof globalThis !== 'undefined' ? globalThis : global
  const ErrorUtils = g?.ErrorUtils
  if (!ErrorUtils?.setGlobalHandler || g.__synpairErrorHandler) return
  try {
    const prev = typeof ErrorUtils.getGlobalHandler === 'function' ? ErrorUtils.getGlobalHandler() : null
    ErrorUtils.setGlobalHandler((error: any, isFatal?: boolean) => {
      try {
        const detail = `[GlobalError] ${error?.name ?? ''} ${error?.message ?? ''}\n${error?.stack ?? ''}`
        if (isFatal) log.fatal(detail)
        else log.crash(detail)
      } catch {}
      prev?.(error, isFatal)
    })
    g.__synpairErrorHandler = true
  } catch {}
}

if (process.env.NODE_ENV !== 'development') {
  installConsoleRedirect()
  installRejectionHandler()
  installGlobalErrorBackup()
  setJSExceptionHandler(errorHandler)

  setNativeExceptionHandler((errorString) => {
    log.fatal(`[Native] ${errorString}`)
    console.log('+++++', errorString, '+++++')
  }, false)
}

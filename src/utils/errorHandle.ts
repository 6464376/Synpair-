// import { exitApp } from '@/utils/common'
import { setJSExceptionHandler, setNativeExceptionHandler } from 'react-native-exception-handler'
import { log } from '@/utils/log'
import { toast } from './tools'

/**
 * Synpair 全局异常处理
 * - 不再弹出「应用出 bug 了，请到 GitHub 反馈」的阻断式弹窗
 * - 只给一句轻提示，错误详情写入日志（设置-其他-错误日志 可查）
 * - 页面级异常优先由 ErrorBoundary 兜住，不会走到这里
 */
const errorHandler = (e: Error, isFatal: boolean) => {
  toast('刚才那一步出了点问题，已记录，可以继续使用')
  log.error(`[${isFatal ? 'Fatal' : 'NonFatal'}] ${e?.name ?? ''} ${e?.message ?? ''}\n${e?.stack ?? ''}`)
}

if (process.env.NODE_ENV !== 'development') {
  setJSExceptionHandler(errorHandler)

  setNativeExceptionHandler((errorString) => {
    log.error(errorString)
    console.log('+++++', errorString, '+++++')
  }, false)
}

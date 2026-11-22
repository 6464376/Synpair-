import settingState from '@/store/setting/state'
import { setApiSource } from './apiSource'
import { setUserApi } from './userApi'

/**
 * 音源自检
 *
 * 自定义音源脚本在原生层是单实例的（同一时刻只能加载一个），
 * 因此检测只能串行进行：逐个加载脚本、等待脚本回报初始化结果。
 * 探测期间通过 global.lx.probeApiSourceId 标记，避免覆盖当前生效的音源。
 */

export type SourceCheckStatus = 'ok' | 'fail' | 'skipped'

export interface SourceCheckResult {
  id: string
  status: SourceCheckStatus
  /** 耗时（毫秒） */
  ms: number
  message?: string
}

const PROBE_TIMEOUT = 15_000

const resetInitPromise = () => {
  global.lx.apiInitPromise[0] = new Promise<boolean>(resolve => {
    global.lx.apiInitPromise[1] = false
    global.lx.apiInitPromise[2] = (result: boolean) => {
      global.lx.apiInitPromise[1] = true
      resolve(result)
    }
  })
  return global.lx.apiInitPromise[0]
}

/** 探测单个音源：加载脚本 + 等待初始化结果 */
export const probeApiSource = async(id: string): Promise<SourceCheckResult> => {
  if (!/^user_api/.test(id)) {
    return { id, status: 'skipped', ms: 0, message: '系统音源无需检测' }
  }

  const initPromise = resetInitPromise()
  global.lx.probeApiSourceId = id
  const start = Date.now()

  try {
    await setUserApi(id)
    const ok = await Promise.race([
      initPromise,
      new Promise<boolean>(resolve => {
        setTimeout(() => { resolve(false) }, PROBE_TIMEOUT)
      }),
    ])
    return {
      id,
      status: ok ? 'ok' : 'fail',
      ms: Date.now() - start,
      message: ok ? undefined : '初始化超时',
    }
  } catch (err: any) {
    return {
      id,
      status: 'fail',
      ms: Date.now() - start,
      message: err?.message ?? '脚本加载失败',
    }
  } finally {
    global.lx.probeApiSourceId = ''
  }
}

/**
 * 依次检测多个音源。
 * 检测结束后会重新加载当前生效的音源，保证播放不受影响。
 */
export const checkApiSources = async(
  ids: string[],
  onResult?: (result: SourceCheckResult) => void,
): Promise<SourceCheckResult[]> => {
  const results: SourceCheckResult[] = []

  for (const id of ids) {
    const result = await probeApiSource(id)
    results.push(result)
    onResult?.(result)
  }

  // 探测过程替换了原生脚本，这里把当前生效音源装载回去
  const current = settingState.setting['common.apiSource']
  if (current) setApiSource(current)

  return results
}

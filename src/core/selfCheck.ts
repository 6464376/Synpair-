import { NativeModules, Platform } from 'react-native'
import TrackPlayer, { State as TPState } from 'react-native-track-player'

import defaultSetting from '@/config/defaultSetting'
import settingState from '@/store/setting/state'
import { state as userApiState } from '@/store/userApi/state'
import playerState from '@/store/player/state'
import apiSourceInfo from '@/utils/musicSdk/api-source-info'
import musicSdk, { hasCapability } from '@/utils/musicSdk'
import { log, getLogEntries, getLogHealth } from '@/utils/log'
import {
  existsFile,
  externalStorageDirectoryPath,
  mkdir,
  privateStorageDirectoryPath,
  unlink,
  writeFile,
} from '@/utils/fs'
import { isBuiltinBg, builtinBgColor } from '@/config/builtinBackgrounds'

/**
 * 软件整体自检
 *
 * 运行日志只能记「跑的时候撞上的错」，撞不上的问题（设置项丢了、音源脚本没加载、
 * 背景图被删了、导出目录没权限…）永远进不了日志，用户反馈「检测不出来」就是这个原因。
 * 这里做一次主动巡检：把平时只能靠用户踩到的问题逐个探一遍，
 * 结果统一写进运行日志（软件 / 音源 / 功能三类），日志页还能直接导出。
 *
 * 设计约定：
 *  - 每一项独立 try/catch，单项炸了只影响那一项，不能让整个自检崩掉；
 *  - 只在真的有问题时写日志，全好就只写一条汇总，避免刷屏；
 *  - 网络探测带超时，最坏情况整体也能在几秒内结束。
 */

export type CheckStatus = 'ok' | 'warn' | 'error'

export interface CheckItem {
  id: string
  title: string
  status: CheckStatus
  /** 给用户看的结论，必须是能照着做的句子 */
  detail: string
  cat: 'app' | 'source' | 'feature'
}

export interface SelfCheckResult {
  items: CheckItem[]
  okCount: number
  warnCount: number
  errorCount: number
  startedAt: number
  duration: number
}

const TIMEOUT = 6000

const withTimeout = async<T>(task: Promise<T>, ms = TIMEOUT): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | null = null
  try {
    return await Promise.race([
      task,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => { reject(new Error(`超时（>${ms}ms）`)) }, ms)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

const anySetting = () => settingState.setting as unknown as Record<string, any>
const defaultAny = defaultSetting as unknown as Record<string, any>

/** 1. 设置项完整性：缺键 / 类型不对，会让对应开关点了没反应 */
const checkSettings = (): CheckItem => {
  const current = anySetting()
  const missing: string[] = []
  const wrongType: string[] = []
  for (const key of Object.keys(defaultAny)) {
    const value = current[key]
    if (value === undefined) {
      missing.push(key)
      continue
    }
    const def = defaultAny[key]
    if (Array.isArray(def)) {
      if (!Array.isArray(value)) wrongType.push(key)
    } else if (def === null) {
      // 默认值为 null 表示「可空」：只要不是 undefined（已在上方 continue）
      // 就视为合法。之前用 typeof 比较时，typeof null === 'object'，
      // 会把合法的字符串值（如 common.langId 的 'zh_cn'）误判为类型不符。
      // 可空类型的合法值范围由写入侧把关，这里不再用 typeof 一刀切。
    } else if (typeof value !== typeof def) {
      wrongType.push(key)
    }
  }

  if (missing.length || wrongType.length) {
    const parts: string[] = []
    if (missing.length) parts.push(`缺失 ${missing.length} 项（${missing.slice(0, 6).join('、')}${missing.length > 6 ? '…' : ''}）`)
    if (wrongType.length) parts.push(`类型不符 ${wrongType.length} 项（${wrongType.slice(0, 6).join('、')}${wrongType.length > 6 ? '…' : ''}）`)
    return {
      id: 'settings',
      title: '设置项完整性',
      status: 'error',
      detail: `${parts.join('，')}。这些开关会点了没反应，建议恢复默认设置或重装。`,
      cat: 'app',
    }
  }
  return { id: 'settings', title: '设置项完整性', status: 'ok', detail: `${Object.keys(defaultAny).length} 项全部就位`, cat: 'app' }
}

/** 2. 当前音源是否真的存在且可用 */
const checkActiveSource = (): CheckItem => {
  const current = String(anySetting()['common.apiSource'] ?? '')
  if (!current) {
    return { id: 'source_active', title: '当前音源', status: 'error', detail: '没有选择音源，播放和搜索都会失败。', cat: 'source' }
  }
  const builtin = apiSourceInfo.find(item => item.id === current)
  if (builtin) {
    if (builtin.disabled) {
      return { id: 'source_active', title: '当前音源', status: 'warn', detail: `「${builtin.name}」已停用，请到音源管理里换一个。`, cat: 'source' }
    }
    return { id: 'source_active', title: '当前音源', status: 'ok', detail: builtin.name, cat: 'source' }
  }
  const custom = userApiState.list.find(item => item.id === current)
  if (custom) {
    return { id: 'source_active', title: '当前音源', status: 'ok', detail: custom.name, cat: 'source' }
  }
  return {
    id: 'source_active',
    title: '当前音源',
    status: 'error',
    detail: `当前音源 id「${current}」在已安装列表里找不到（脚本可能被删了），请重新选择音源。`,
    cat: 'source',
  }
}

/** 3. 启用的音源列表 */
const checkEnabledSources = (): CheckItem => {
  const list = anySetting()['common.apiSourceList']
  if (!Array.isArray(list) || !list.length) {
    return {
      id: 'source_enabled',
      title: '启用的音源',
      status: 'error',
      detail: '一个音源都没启用，搜索和播放都会是空的。',
      cat: 'source',
    }
  }
  const known = new Set([...apiSourceInfo.map(item => item.id), ...userApiState.list.map(item => item.id)])
  const unknown = (list as string[]).filter(id => !known.has(id))
  if (unknown.length) {
    return {
      id: 'source_enabled',
      title: '启用的音源',
      status: 'warn',
      detail: `启用了 ${list.length} 个音源，其中 ${unknown.join('、')} 已经不存在，建议在音源管理里清理。`,
      cat: 'source',
    }
  }
  return { id: 'source_enabled', title: '启用的音源', status: 'ok', detail: `启用 ${list.length} 个`, cat: 'source' }
}

/** 4. 自定义音源脚本加载状态 */
const checkScripts = (): CheckItem => {
  if (!userApiState.list.length) {
    return { id: 'source_scripts', title: '自定义音源脚本', status: 'ok', detail: '未导入自定义脚本', cat: 'source' }
  }
  const failed = userApiState.list.filter(item => (item as any).status === false)
  if (failed.length) {
    return {
      id: 'source_scripts',
      title: '自定义音源脚本',
      status: 'error',
      detail: `${failed.map(item => item.name).join('、')} 加载失败（脚本报错或版本不兼容），这些音源会取不到链接。`,
      cat: 'source',
    }
  }
  return { id: 'source_scripts', title: '自定义音源脚本', status: 'ok', detail: `${userApiState.list.length} 个脚本均正常`, cat: 'source' }
}

/** 5. 汽水 Cookie：启用了却没填，是搜索空的常见原因 */
const checkQishuiCookie = (): CheckItem => {
  const list = anySetting()['common.apiSourceList']
  const enabled = Array.isArray(list) && (list as string[]).includes('qs')
  if (!enabled) return { id: 'source_qs', title: '汽水音乐', status: 'ok', detail: '未启用', cat: 'source' }
  const cookie = String(anySetting()['common.qsCookie'] ?? '').trim()
  if (!cookie) {
    return {
      id: 'source_qs',
      title: '汽水音乐',
      status: 'warn',
      detail: '已启用但没有填 Cookie，汽水搜索会直接失败（设置 → 音源 → 汽水音乐）。',
      cat: 'source',
    }
  }
  return { id: 'source_qs', title: '汽水音乐', status: 'ok', detail: 'Cookie 已配置', cat: 'source' }
}

/** 6. 私有目录可写（日志、缓存、下载都依赖它） */
const checkPrivateStorage = async(): Promise<CheckItem> => {
  const file = `${privateStorageDirectoryPath}/.selfcheck`
  try {
    await writeFile(file, String(Date.now()))
    const ok = await existsFile(file)
    await unlink(file)
    if (!ok) throw new Error('写入后读不到文件')
    return { id: 'storage_private', title: '应用私有存储', status: 'ok', detail: '可读写', cat: 'feature' }
  } catch (err: any) {
    return {
      id: 'storage_private',
      title: '应用私有存储',
      status: 'error',
      detail: `不可写：${err?.message ?? err}。日志、缓存、下载都会失败。`,
      cat: 'feature',
    }
  }
}

/** 7. 导出目录（Download/Synpair/logs）可写 */
const checkExportDir = async(): Promise<CheckItem> => {
  const dir = `${externalStorageDirectoryPath}/Download/Synpair/logs`
  const file = `${dir}/.selfcheck`
  try {
    await mkdir(dir)
    await writeFile(file, 'ok')
    await unlink(file)
    return { id: 'storage_export', title: '日志导出目录', status: 'ok', detail: dir, cat: 'feature' }
  } catch (err: any) {
    return {
      id: 'storage_export',
      title: '日志导出目录',
      status: 'warn',
      detail: `不可写：${err?.message ?? err}。导出日志会失败，需要给「存储」权限。`,
      cat: 'feature',
    }
  }
}

/** 8. 最近日志里堆积的错误 + 上次是否闪退 */
const checkLogs = async(): Promise<CheckItem> => {
  try {
    const health = getLogHealth()
    if (health.lastWriteError) {
      return {
        id: 'logs',
        title: '近期错误与日志写入',
        status: 'error',
        detail: `日志最近写入失败（累计 ${health.failedWriteBatches} 批）：${health.lastWriteError}。请检查应用私有存储。`,
        cat: 'app',
      }
    }
    const entries = await getLogEntries()
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000
    const errors = entries.filter(item => item.level === 'error')
    const recent = errors.filter(item => item.time >= dayAgo)
    if (recent.length) {
      return {
        id: 'logs',
        title: '近期错误',
        status: 'warn',
        detail: `最近 24 小时有 ${recent.length} 条错误（累计 ${errors.length} 条），最新一条：${recent[recent.length - 1].msg.slice(0, 80)}`,
        cat: 'app',
      }
    }
    return { id: 'logs', title: '近期错误', status: 'ok', detail: `最近 24 小时无错误（累计 ${errors.length} 条）`, cat: 'app' }
  } catch (err: any) {
    return { id: 'logs', title: '近期错误', status: 'warn', detail: `日志读取失败：${err?.message ?? err}`, cat: 'app' }
  }
}

/** 9. 网络连通性：音源接口都走这条链路 */
const checkNetwork = async(): Promise<CheckItem> => {
  const targets = ['https://api.qishui.com', 'https://music.163.com']
  const failed: string[] = []
  for (const url of targets) {
    try {
      const res = await withTimeout(fetch(url, { method: 'HEAD' }), 5000)
      if (res.status >= 500) failed.push(`${url} ${res.status}`)
    } catch (err: any) {
      failed.push(`${url} ${err?.message ?? '不可达'}`)
    }
  }
  if (failed.length === targets.length) {
    return {
      id: 'network',
      title: '网络连通性',
      status: 'error',
      detail: `音源接口全部不可达（${failed.join('；')}）。检查网络、代理或系统时间。`,
      cat: 'source',
    }
  }
  if (failed.length) {
    return { id: 'network', title: '网络连通性', status: 'warn', detail: `部分不可达：${failed.join('；')}`, cat: 'source' }
  }
  return { id: 'network', title: '网络连通性', status: 'ok', detail: `${targets.length} 个接口均可达`, cat: 'source' }
}

/** 10. 自定义背景图还在不在 */
const checkBgImage = async(): Promise<CheckItem> => {
  const path = String(anySetting()['theme.customBgImage'] ?? '')
  if (!path) return { id: 'theme_bg', title: '自定义背景', status: 'ok', detail: '未设置', cat: 'app' }
  if (isBuiltinBg(path)) {
    return { id: 'theme_bg', title: '自定义背景', status: 'ok', detail: `内置背景（${builtinBgColor(path) ? '纯色' : '内置'}）`, cat: 'app' }
  }
  try {
    if (await existsFile(path)) return { id: 'theme_bg', title: '自定义背景', status: 'ok', detail: '图片存在', cat: 'app' }
    return {
      id: 'theme_bg',
      title: '自定义背景',
      status: 'warn',
      detail: `背景图已被删除或移动：${path}。重新选一张即可。`,
      cat: 'app',
    }
  } catch (err: any) {
    return { id: 'theme_bg', title: '自定义背景', status: 'warn', detail: `读取失败：${err?.message ?? err}`, cat: 'app' }
  }
}

/** 11. 原生模块：部分功能（相册选图、文件夹）依赖它们 */
const checkNative = (): CheckItem => {
  // async-storage 2.x 的原生模块名是 RNCAsyncStorage（旧版叫 RCTAsyncLocalStorage），
  // 这里只检查当前库真实暴露的名字，避免拿着过时名字永远报「缺少」。
  const missing = ['UtilsModule', 'RNFSManager', 'RNCAsyncStorage', 'TrackPlayerModule'].filter(name => !(NativeModules as any)[name])
  if (missing.length) {
    return {
      id: 'native',
      title: '原生模块',
      status: 'warn',
      detail: `缺少 ${missing.join('、')}，相关功能可能不可用（安装包不完整？）。`,
      cat: 'app',
    }
  }
  return { id: 'native', title: '原生模块', status: 'ok', detail: `${Platform.OS} 关键模块齐全`, cat: 'app' }
}

/** 12. 播放器：同时核对 JS 歌曲状态与原生服务/队列，覆盖后台控制失灵的前置异常 */
const checkPlayer = async(): Promise<CheckItem> => {
  const music = playerState.playMusicInfo.musicInfo
  const songName = (music as any)?.name ?? '未命名'
  const { playIndex, playerPlayIndex, playerListId } = playerState.playInfo
  if (music && playerListId && playIndex < 0 && playerPlayIndex < 0) {
    return {
      id: 'player',
      title: '播放器与媒体控制',
      status: 'warn',
      detail: `已选定《${songName}》，但播放索引是 -1（列表可能已被清空），重新点一次播放即可。`,
      cat: 'app',
    }
  }

  if (!global.lx.playerStatus.isInitialized) {
    if (music) {
      return {
        id: 'player',
        title: '播放器与媒体控制',
        status: 'error',
        detail: `界面仍保留《${songName}》，但原生播放器未初始化，通知栏和锁屏控制会失效。请重新播放歌曲。`,
        cat: 'app',
      }
    }
    return { id: 'player', title: '播放器与媒体控制', status: 'ok', detail: '当前没有播放中的歌曲', cat: 'app' }
  }

  const [nativeState, queue] = await Promise.all([TrackPlayer.getState(), TrackPlayer.getQueue()])
  if (music && !queue.length) {
    return {
      id: 'player',
      title: '播放器与媒体控制',
      status: 'error',
      detail: `界面显示《${songName}》，但原生播放队列为空，远程控制没有可操作曲目。请重新播放。`,
      cat: 'app',
    }
  }
  if (!music && nativeState === TPState.Playing) {
    return {
      id: 'player',
      title: '播放器与媒体控制',
      status: 'warn',
      detail: '原生播放器正在播放，但界面没有当前歌曲，状态已脱节。可在通知栏暂停后重新播放。',
      cat: 'app',
    }
  }
  return {
    id: 'player',
    title: '播放器与媒体控制',
    status: 'ok',
    detail: music ? `《${songName}》；原生状态 ${nativeState}；队列 ${queue.length} 项` : `原生状态 ${nativeState}；队列 ${queue.length} 项`,
    cat: 'app',
  }
}

/** 13. 音源能力声明：缺能力的音源会让页签点开是空的 */
const checkCapabilities = (): CheckItem => {
  try {
    const ids: string[] = (musicSdk.sources as any[]).map(item => item.id)
    const noSearch = ids.filter(id => !hasCapability(id as LX.OnlineSource, 'search'))
    if (noSearch.length) {
      return {
        id: 'caps',
        title: '音源能力',
        status: 'warn',
        detail: `${noSearch.join('、')} 不支持搜索，这些音源在搜索页会被跳过。`,
        cat: 'source',
      }
    }
    return { id: 'caps', title: '音源能力', status: 'ok', detail: `${ids.length} 个音源能力声明正常`, cat: 'source' }
  } catch (err: any) {
    return { id: 'caps', title: '音源能力', status: 'warn', detail: `读取失败：${err?.message ?? err}`, cat: 'source' }
  }
}

const runCheck = async(task: () => CheckItem | Promise<CheckItem>, fallbackTitle: string, id: string): Promise<CheckItem> => {
  try {
    return await task()
  } catch (err: any) {
    return { id, title: fallbackTitle, status: 'warn', detail: `自检项异常：${err?.message ?? err}`, cat: 'app' }
  }
}

/** 跑一次完整自检：结果同时写进运行日志 */
export const runSelfCheck = async(): Promise<SelfCheckResult> => {
  const startedAt = Date.now()
  const items: CheckItem[] = []

  items.push(await runCheck(checkSettings, '设置项完整性', 'settings'))
  items.push(await runCheck(checkActiveSource, '当前音源', 'source_active'))
  items.push(await runCheck(checkEnabledSources, '启用的音源', 'source_enabled'))
  items.push(await runCheck(checkScripts, '自定义音源脚本', 'source_scripts'))
  items.push(await runCheck(checkQishuiCookie, '汽水音乐', 'source_qs'))
  items.push(await runCheck(checkCapabilities, '音源能力', 'caps'))
  items.push(await runCheck(checkPrivateStorage, '应用私有存储', 'storage_private'))
  items.push(await runCheck(checkExportDir, '日志导出目录', 'storage_export'))
  items.push(await runCheck(checkBgImage, '自定义背景', 'theme_bg'))
  items.push(await runCheck(checkNative, '原生模块', 'native'))
  items.push(await runCheck(checkPlayer, '播放器', 'player'))
  items.push(await runCheck(checkLogs, '近期错误', 'logs'))
  items.push(await runCheck(checkNetwork, '网络连通性', 'network'))

  const okCount = items.filter(item => item.status === 'ok').length
  const warnCount = items.filter(item => item.status === 'warn').length
  const errorCount = items.filter(item => item.status === 'error').length
  const duration = Date.now() - startedAt

  // 只在有结论要记的时候写日志：逐条写问题，最后补一条汇总
  for (const item of items) {
    if (item.status === 'ok') continue
    const line = `[自检] ${item.title}：${item.detail}`
    if (item.cat === 'source') {
      if (item.status === 'error') log.sourceError(line)
      else log.sourceWarn(line)
    } else if (item.cat === 'feature') {
      if (item.status === 'error') log.featureError(line)
      else log.featureWarn(line)
    } else {
      if (item.status === 'error') log.error(line)
      else log.warn(line)
    }
  }
  const summary = `[自检] 完成：正常 ${okCount} 项，提醒 ${warnCount} 项，异常 ${errorCount} 项，耗时 ${duration}ms`
  if (errorCount) log.error(summary)
  else if (warnCount) log.warn(summary)
  else log.feature(summary)

  return { items, okCount, warnCount, errorCount, startedAt, duration }
}

/** 自检结果转成可复制 / 可导出的纯文本 */
export const formatSelfCheckReport = (result: SelfCheckResult): string => {
  const label = { ok: '正常', warn: '提醒', error: '异常' }
  const lines = [
    `Synpair 整体自检 ${new Date(result.startedAt).toLocaleString()}`,
    `正常 ${result.okCount} · 提醒 ${result.warnCount} · 异常 ${result.errorCount} · 耗时 ${result.duration}ms`,
    '',
    ...result.items.map(item => `[${label[item.status]}] ${item.title}：${item.detail}`),
  ]
  return lines.join('\n')
}

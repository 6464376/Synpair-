import { getData, saveData } from '@/plugins/storage'

/**
 * 已下载歌曲记录
 *
 * 之前下载完只有一个 toast，软件里完全看不到「下过哪些歌」。
 * 这里单独存一份记录（不依赖扫描磁盘，扫描在 Android 10+ 上权限很不稳定），
 * 资料库里的「已下载歌曲」列表直接读它。
 */
const KEY = '@download_records'
const MAX = 300

export interface DownloadRecord {
  id: string
  musicId: string
  name: string
  singer: string
  /** 音源平台 id，如 kw / kg / tx / wy / mg */
  source: string
  /** 平台中文名 */
  sourceLabel: string
  quality: string
  fileName: string
  path: string
  bytes: number
  createdAt: number
}

let items: DownloadRecord[] = []
let inited = false
let initing: Promise<void> | null = null
const listeners = new Set<() => void>()

const emit = () => { listeners.forEach(fn => { fn() }) }

const persist = () => {
  void saveData(KEY, items).catch(() => {})
}

export const initDownloadRecords = async(): Promise<void> => {
  if (inited) return
  if (initing) return initing
  initing = getData<DownloadRecord[]>(KEY)
    .then(data => {
      if (Array.isArray(data)) items = data.filter(item => item && item.id && item.path)
      inited = true
      emit()
    })
    .catch(() => {
      // 启动时存储可能还没准备好：清掉 initing，允许之后的读取重试
      initing = null
    })
  return initing
}

export const getDownloadRecords = () => {
  if (!inited && !initing) void initDownloadRecords()
  return items
}
export const isDownloadRecordsInited = () => inited

export const subscribeDownloadRecords = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export const addDownloadRecord = (record: DownloadRecord) => {
  items = [record, ...items.filter(item => item.id !== record.id)].slice(0, MAX)
  persist()
  emit()
}

export const removeDownloadRecord = (id: string) => {
  items = items.filter(item => item.id !== id)
  persist()
  emit()
}

export const clearDownloadRecords = () => {
  items = []
  persist()
  emit()
}

// 模块加载即异步初始化，不必改全局 init 流程；init 完成后会通知订阅者刷新
void initDownloadRecords()

import { getMusicUrl, getPicPath, getLyricInfo } from '@/core/music'
import { downloadFile, existsFile, mkdir, externalStorageDirectoryPath, stat, writeFile } from '@/utils/fs'
import { checkStoragePermissions, formatMusicName, requestStoragePermission, toast } from '@/utils/tools'
import settingState from '@/store/setting/state'
import { log } from '@/utils/log'
import { addDownloadRecord } from '@/core/downloadRecords'

/**
 * 下载当前播放的歌曲到「Download/Synpair/music」。
 * 移动端移植版原本把下载功能整个砍掉了（core/music/download.ts 只剩取流壳子），
 * 这里直接拿可播放地址写到公共下载目录，并对外暴露进度供应用内弹窗展示。
 */

const EXT_LIST = ['mp3', 'flac', 'm4a', 'aac', 'wav', 'ogg', 'ape', 'wma', 'opus']

const SOURCE_LABEL: Record<string, string> = {
  kw: '酷我音乐',
  kg: '酷狗音乐',
  tx: 'QQ 音乐',
  wy: '网易云音乐',
  mg: '咪咕音乐',
  qs: '汽水音乐',
  bd: '百度音乐',
  xm: '小蜜音乐',
  local: '本地',
}

export const getSourceLabel = (source: string) => SOURCE_LABEL[source] ?? source

const guessExt = (url: string): string => {
  try {
    const clean = decodeURIComponent(url.split('?')[0].split('#')[0]).toLowerCase()
    for (const ext of EXT_LIST) {
      if (clean.endsWith(`.${ext}`)) return ext
    }
    const matched = /\.(mp3|flac|m4a|aac|wav|ogg|ape|wma|opus)(?=[^a-z0-9]|$)/.exec(clean)
    if (matched) return matched[1]
  } catch {}
  return 'mp3'
}

const safeFileName = (name: string): string => {
  const cleaned = name.replace(/[\\/:*?"<>|\r\n\t]/g, '_').replace(/\s+/g, ' ').trim()
  return (cleaned || '未命名歌曲').slice(0, 80)
}

const getExtFromUrl = async(url: string, fallback: string) => guessExt(url) || fallback

export interface DownloadProgress {
  phase: 'preparing' | 'downloading' | 'verifying' | 'done' | 'error'
  /** 0~100 */
  percent: number
  bytesWritten: number
  totalBytes: number
  message?: string
}

export interface DownloadResult {
  path: string
  fileName: string
  bytes: number
  name: string
  singer: string
  source: string
  sourceLabel: string
  quality: string
  createdAt: number
  /** 同时下载的封面 / 歌词文件（未勾选或获取失败时为空） */
  coverPath?: string
  lyricPath?: string
}

/** 下载前可选的参数 */
export interface DownloadOptions {
  /** 本次下载指定音质，不传则用全局播放音质 */
  quality?: LX.Quality
  /** 是否同时下载专辑封面（同名 .jpg） */
  withCover?: boolean
  /** 是否同时下载歌词（同名 .lrc） */
  withLyric?: boolean
}

export type DownloadProgressHandler = (progress: DownloadProgress) => void

interface QueueItem {
  musicInfo: LX.Music.MusicInfo | LX.Download.ListItem
  options: DownloadOptions
  onProgress?: DownloadProgressHandler
  resolve: (result: DownloadResult) => void
  reject: (err: any) => void
}

let activeCount = 0
const queue: QueueItem[] = []

const getMaxConcurrent = () => {
  const n = parseInt(String(settingState.setting['download.concurrentCount'] ?? 3), 10)
  return Math.min(Math.max(1, isNaN(n) ? 3 : n), 5)
}

/** 是否有下载任务在跑或排队（用于界面判断是否忙碌） */
export const isDownloading = () => activeCount > 0 || queue.length > 0

const processQueue = () => {
  while (activeCount < getMaxConcurrent() && queue.length > 0) {
    const item = queue.shift()!
    activeCount++
    void runQueuedDownload(item).finally(() => {
      activeCount--
      processQueue()
    })
  }
}

const runQueuedDownload = async(item: QueueItem) => {
  try {
    const result = await doDownload(item.musicInfo, item.options, item.onProgress)
    item.resolve(result)
  } catch (err) {
    item.reject(err)
  }
}

export const DOWNLOAD_DIR = `${externalStorageDirectoryPath}/Download/Synpair/music`

/**
 * @param musicInfo 当前播放的歌曲（本地歌曲不支持）
 * @param onProgress 下载进度回调，用于应用内展示
 */
const doDownload = async(
  musicInfo: LX.Music.MusicInfo | LX.Download.ListItem,
  options: DownloadOptions = {},
  onProgress?: DownloadProgressHandler,
): Promise<DownloadResult> => {
  const info = 'progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo
  if (info.source === 'local') throw new Error('本地歌曲无需下载')
  const { quality: optQuality, withCover = true, withLyric = false } = options

  const emit = (p: DownloadProgress) => { onProgress?.(p) }
  emit({ phase: 'preparing', percent: 0, bytesWritten: 0, totalBytes: 0, message: '正在检查存储权限' })

  const granted = await checkStoragePermissions() || await requestStoragePermission()
  if (!granted) throw new Error('没有存储权限')

  const quality = String(optQuality ?? settingState.setting['player.playQuality'] ?? '128k')
  const source = String(info.source ?? '')
  const name = String(info.name ?? '')
  const singer = String(info.singer ?? '')
  const sourceLabel = getSourceLabel(source)

  try {
    emit({ phase: 'preparing', percent: 0, bytesWritten: 0, totalBytes: 0, message: '正在获取下载地址' })
    const url = await getMusicUrl({ musicInfo, quality: quality as LX.Quality, isRefresh: true })
    if (!url) throw new Error('没有拿到可下载地址')

    const dir = DOWNLOAD_DIR
    if (!await existsFile(dir)) await mkdir(dir)

    const base = safeFileName(formatMusicName(settingState.setting['download.fileName'] ?? '歌名 - 歌手', name, singer))
    const ext = await getExtFromUrl(url, 'mp3')
    let fileName = `${base}.${ext}`
    let path = `${dir}/${fileName}`
    let index = 1
    while (await existsFile(path)) {
      fileName = `${base} (${index++}).${ext}`
      path = `${dir}/${fileName}`
    }

    toast(`开始下载 ${name || '歌曲'}`)

    let totalBytes = 0
    let lastPercent = -1
    const task = downloadFile(url, path, {
      connectionTimeout: 20000,
      readTimeout: 30000,
      progressInterval: 400,
      begin: (res: any) => {
        totalBytes = Number(res?.contentLength) || 0
        emit({ phase: 'downloading', percent: 0, bytesWritten: 0, totalBytes, message: '开始下载' })
      },
      progress: (res: any) => {
        const bytesWritten = Number(res?.bytesWritten) || 0
        if (!totalBytes) totalBytes = Number(res?.contentLength) || 0
        const percent = totalBytes > 0 ? Math.min(99, Math.round(bytesWritten / totalBytes * 100)) : 0
        // 同一个百分比不重复刷 UI
        if (percent === lastPercent) return
        lastPercent = percent
        emit({ phase: 'downloading', percent, bytesWritten, totalBytes })
      },
    })
    const res = await task.promise
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`服务器返回 ${res.statusCode}`)
    }

    emit({ phase: 'verifying', percent: 99, bytesWritten: totalBytes, totalBytes, message: '校验文件' })

    // 写完必须校验：之前日志导出就是「目录建了、文件没写进去」，这里不再重蹈覆辙
    let bytes = 0
    try {
      const infoFile = await stat(path)
      bytes = typeof infoFile.size === 'number' ? infoFile.size : Number(infoFile.size) || 0
    } catch {}
    if (!bytes) bytes = res.bytesWritten || 0
    if (!bytes) throw new Error('文件写入后校验为空')

    // 附加文件（封面 / 歌词）：失败不影响音频，本身只是锦上添花
    let coverPath: string | undefined
    let lyricPath: string | undefined
    if (withCover) {
      try {
        emit({ phase: 'verifying', percent: 99, bytesWritten: totalBytes, totalBytes, message: '保存封面' })
        const picUrl = await getPicPath({ musicInfo, isRefresh: false })
        if (picUrl) {
          const target = `${dir}/${base}.jpg`
          await downloadFile(picUrl, target, { connectionTimeout: 15000 }).promise
          if (await existsFile(target)) coverPath = target
        }
      } catch (err: any) {
        log.featureWarn(`封面下载失败：${name} ${err?.message ?? err}`)
      }
    }
    if (withLyric) {
      try {
        emit({ phase: 'verifying', percent: 99, bytesWritten: totalBytes, totalBytes, message: '保存歌词' })
        const lyricInfo = await getLyricInfo({
          musicInfo: info as LX.Music.MusicInfoOnline,
          isRefresh: false,
        })
        if (lyricInfo?.lyric) {
          const target = `${dir}/${base}.lrc`
          await writeFile(target, lyricInfo.lyric, 'utf8')
          if (await existsFile(target)) lyricPath = target
        }
      } catch (err: any) {
        log.featureWarn(`歌词保存失败：${name} ${err?.message ?? err}`)
      }
    }

    const result: DownloadResult = {
      path,
      fileName,
      bytes,
      name,
      singer,
      source,
      sourceLabel,
      quality,
      createdAt: Date.now(),
      coverPath,
      lyricPath,
    }
    addDownloadRecord({
      id: `${source}_${info.id}_${result.createdAt}`,
      musicId: String(info.id ?? ''),
      name,
      singer,
      source,
      sourceLabel,
      quality,
      fileName,
      path,
      bytes,
      createdAt: result.createdAt,
    })
    emit({ phase: 'done', percent: 100, bytesWritten: bytes, totalBytes: bytes || totalBytes, message: '下载完成' })
    return result
  } catch (err: any) {
    log.featureError(`下载失败：${name} ${err?.message ?? err}`)
    emit({ phase: 'error', percent: 0, bytesWritten: 0, totalBytes: 0, message: err?.message ?? '下载失败' })
    throw err
  }
}

/**
 * 下载一首歌：进入并发队列，最多同时下载 download.concurrentCount 首，
 * 其余排队等待。Promise 在该首歌完成 / 失败时结算。
 */
export const downloadMusic = (
  musicInfo: LX.Music.MusicInfo | LX.Download.ListItem,
  options: DownloadOptions = {},
  onProgress?: DownloadProgressHandler,
): Promise<DownloadResult> => {
  return new Promise<DownloadResult>((resolve, reject) => {
    queue.push({ musicInfo, options, onProgress, resolve, reject })
    processQueue()
  })
}

/**
 * 批量下载：把多首歌依次放进同一并发队列，全部结算后返回结果数组。
 */
export const batchDownload = (
  musicInfos: Array<LX.Music.MusicInfo | LX.Download.ListItem>,
  options: DownloadOptions = {},
  onProgress?: DownloadProgressHandler,
): Promise<PromiseSettledResult<DownloadResult>[]> => {
  return Promise.allSettled(musicInfos.map(m => downloadMusic(m, options, onProgress)))
}

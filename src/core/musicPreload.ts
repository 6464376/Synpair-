import { getMusicUrl } from '@/core/music'
import { getPlayQuality } from '@/core/music/utils'
import { getList } from '@/core/player/playInfo'
import { getMusicUrl as getCachedMusicUrl } from '@/utils/data'
import settingState from '@/store/setting/state'
import playerState from '@/store/player/state'
import { log } from '@/utils/log'

/**
 * 歌曲预加载（音频地址，不只是歌词）
 *
 * 歌词预加载只解决"歌词空白"，切歌时真正慢的是「取播放地址」这一步：
 * 音源脚本要现场请求、解析、换源，往往 1~3 秒，表现就是按下一首后先卡一段。
 * 这里在切歌之后，把播放列表里后续 N 首的播放地址提前解析好并写进 URL 缓存
 * （getMusicUrl 成功后会 saveMusicUrl），轮到它们时直接命中缓存，几乎秒开。
 *
 * 约束：
 *  - 串行 + 间隔，避免和当前歌曲取流抢带宽；
 *  - 已有缓存的地址直接跳过，不重复请求；
 *  - 切歌 / 关开关用 token 打断上一轮；
 *  - 本地歌曲、已下载歌曲不参与（本地取流本来就快，不需要预热）。
 */

type ListItem = LX.Music.MusicInfo | LX.Download.ListItem

const DONE_LIMIT = 200
const done = new Set<string>()
let token = 0

const idOf = (item: ListItem): string => {
  const info = 'progress' in item ? item.metadata.musicInfo : item
  return `${info.source}_${info.id}`
}

const infoOf = (item: ListItem): LX.Music.MusicInfo => ('progress' in item ? item.metadata.musicInfo : item)

const delay = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms) })

const shouldSkip = (info: LX.Music.MusicInfo) => info.source == 'local'

const run = async(targets: ListItem[], myToken: number) => {
  // 给当前歌曲取流留一个短暂窗口，然后立即开始预热，别让切歌后的下一首还要现场取流
  await delay(900)
  for (const item of targets) {
    if (myToken !== token) return
    const info = infoOf(item)
    const key = idOf(item)
    if (done.has(key) || shouldSkip(info)) continue
    try {
      const quality = getPlayQuality(settingState.setting['player.playQuality'], info as LX.Music.MusicInfoOnline)
      const cached = await getCachedMusicUrl(info, quality)
      if (cached) {
        done.add(key)
        continue
      }
      await getMusicUrl({ musicInfo: item })
      done.add(key)
      if (done.size > DONE_LIMIT) {
        const first = done.values().next().value
        if (first) done.delete(first)
      }
    } catch (err: any) {
      log.playerWarn(`预加载音频地址失败：${info.name} ${err?.message ?? err}`)
    }
    await delay(300)
  }
}

/**
 * @param musicInfo 当前正在播放的歌曲
 * @param listId 当前播放列表 id
 */
export const preloadMusicUrls = (musicInfo: ListItem | null, listId: string | null) => {
  const myToken = ++token
  if (!settingState.setting['player.musicPreloadEnable']) return
  if (!musicInfo || !listId) return

  const rawCount = Number(settingState.setting['player.musicPreloadCount'] ?? 2)
  const count = Math.min(6, Math.max(1, Math.round(rawCount)))
  const list = getList(listId) as ListItem[]
  if (!list.length) return

  const curId = infoOf(musicInfo).id
  const index = list.findIndex(item => infoOf(item).id === curId)
  if (index < 0) return

  const targets: ListItem[] = []
  // 1) 「稍后播放」队列优先（下一首大概率从这里出）
  for (const item of playerState.tempPlayList) {
    if (targets.length >= count) break
    targets.push(item.musicInfo as ListItem)
  }
  // 2) 播放列表里当前歌之后的 N 首（列表循环时绕回开头）
  for (let i = 1; i < list.length && targets.length < count; i++) {
    const item = list[(index + i) % list.length]
    if (!item || targets.some(t => idOf(t) === idOf(item))) continue
    targets.push(item)
  }

  if (!targets.length) return
  void run(targets, myToken)
}

/** 清空"已预热"标记（切换音源 / 清缓存后调用，让地址重新解析） */
export const resetMusicPreloadCache = () => {
  done.clear()
}

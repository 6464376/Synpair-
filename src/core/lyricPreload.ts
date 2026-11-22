import { getLyricInfo } from '@/core/music'
import { getList } from '@/core/player/playInfo'
import settingState from '@/store/setting/state'
import playerState from '@/store/player/state'
import { log } from '@/utils/log'

/**
 * 歌词预加载
 * 在切到一首歌之后，把播放列表里后面 N 首的歌词提前拉下来存进缓存，
 * 这样下一首开始时歌词是「秒出」的，不会因为现取歌词而先空白一段。
 * - 串行 + 间隔，避免和当前歌曲取流抢网络
 * - 已经缓存过的（getLyricInfo 会自己读缓存）直接跳过
 * - 切歌时用 token 打断上一轮，不会给旧列表浪费流量
 */

type ListItem = LX.Music.MusicInfo | LX.Download.ListItem

const DONE_LIMIT = 300
const done = new Set<string>()
let token = 0

const idOf = (item: ListItem): string => {
  const info = 'progress' in item ? item.metadata.musicInfo : item
  return `${info.source}_${info.id}`
}

const delay = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms) })

const run = async(targets: ListItem[], myToken: number) => {
  // 等当前歌曲的取流 / 歌词先走完，再悄悄开始
  await delay(1400)
  for (const item of targets) {
    if (myToken !== token) return
    const key = idOf(item)
    if (done.has(key)) continue
    try {
      await getLyricInfo({ musicInfo: item })
      done.add(key)
      if (done.size > DONE_LIMIT) {
        const first = done.values().next().value
        if (first) done.delete(first)
      }
      const info = 'progress' in item ? item.metadata.musicInfo : item
      log.lyric(`预加载歌词成功：${info.name} - ${info.singer}`)
    } catch (err: any) {
      const info = 'progress' in item ? item.metadata.musicInfo : item
      log.lyricWarn(`预加载歌词失败：${info.name} ${err?.message ?? err}`)
    }
    await delay(450)
  }
}

/**
 * @param musicInfo 当前正在播放的歌曲
 * @param listId 当前播放列表 id
 */
export const preloadLyrics = (musicInfo: ListItem | null, listId: string | null) => {
  const myToken = ++token
  if (!settingState.setting['player.lyricPreloadEnable']) return
  if (!musicInfo || !listId) return

  const rawCount = Number(settingState.setting['player.lyricPreloadCount'] ?? 3)
  const count = Math.min(10, Math.max(1, Math.round(rawCount)))
  const list = getList(listId) as ListItem[]
  if (list.length < 2) return

  const curId = 'progress' in musicInfo ? musicInfo.metadata.musicInfo.id : musicInfo.id
  const index = list.findIndex(item => {
    const info = 'progress' in item ? item.metadata.musicInfo : item
    return info.id === curId
  })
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
  log.lyric(`开始歌词预加载：${targets.length} 首`)
  void run(targets, myToken)
}

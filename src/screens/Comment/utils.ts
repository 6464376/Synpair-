import { toNewMusicInfo, toOldMusicInfo } from '@/utils'
import music, { findMusic, hasCapability } from '@/utils/musicSdk'

export interface Comment {
  id: string
  text: string
  images?: string[]
  location?: string
  timeStr?: string
  userName: string
  avatar?: string
  userId?: string
  likedCount?: number
  replyNum?: number
  reply: Comment[]
}
export interface CommentInfo {
  source: LX.OnlineSource
  comments: Comment[]
  total: number
  page: number
  limit: number
  maxPage: number
}

export const getNewComment = async(musicInfo: LX.Music.MusicInfoOnline, page: number, limit: number, retryNum = 0): Promise<CommentInfo> => {
  let resp
  try {
    resp = await (music[musicInfo.source].comment.getComment(toOldMusicInfo(musicInfo), page, limit) as Promise<CommentInfo>)
  } catch (error: any) {
    console.log(error.message)
    if (error.message == '取消请求' || ++retryNum > 2) throw error
    resp = await getNewComment(musicInfo, page, limit, retryNum)
  }
  return resp
}

export const getHotComment = async(musicInfo: LX.Music.MusicInfoOnline, page: number, limit: number, retryNum = 0): Promise<CommentInfo> => {
  let resp
  try {
    resp = await (music[musicInfo.source].comment.getHotComment(toOldMusicInfo(musicInfo), page, limit) as Promise<CommentInfo>)
  } catch (error: any) {
    console.log(error.message)
    if (error.message == '取消请求' || ++retryNum > 2) throw error
    resp = await getHotComment(musicInfo, page, limit, retryNum)
  }
  return resp
}

export const filterList = (list: Comment[]) => {
  const set = new Set()
  return list.filter(c => {
    let id = String(c.id)
    if (set.has(id)) return false
    set.add(id)
    return true
  })
}

export interface CommentSourceItem {
  source: LX.OnlineSource
  musicInfo: LX.Music.MusicInfoOnline
}

/**
 * 计算当前歌曲可切换的评论来源：
 * 首位是正在播放的音源，后面是在其他平台匹配到的同一首歌（按优先级去重）。
 */
export const getCommentSources = async(musicInfo: LX.Music.MusicInfoOnline): Promise<CommentSourceItem[]> => {
  const result: CommentSourceItem[] = []
  // 正在播放的音源本身也要有评论能力才放进去（例如汽水 qs 不支持评论，不应出现在候选里）
  if (hasCapability(musicInfo.source, 'comment')) {
    result.push({ source: musicInfo.source, musicInfo })
  }
  try {
    const matches = await findMusic(musicInfo)
    for (const m of matches) {
      if (!m?.source || m.source == musicInfo.source || m.source == 'local') continue
      // 只收录真正支持评论的音源；汽水（qs）没有评论接口，点了只会「暂不支持评论」，
      // 直接从这里排除，避免切换后白屏/报错。
      if (!hasCapability(m.source, 'comment')) continue
      if (result.some(x => x.source == m.source)) continue
      // findMusic 返回的是各音源 musicSearch 的旧格式数据（只有 songmid，没有 meta）。
      // 评论组件会调用 toOldMusicInfo() 读 meta.songId，旧格式会读到 undefined 导致切换后评论加载失败，
      // 这里统一转成新格式再返回。
      result.push({ source: m.source, musicInfo: toNewMusicInfo(m) as LX.Music.MusicInfoOnline })
    }
  } catch (err) {
    console.log('comment sources find failed', err)
  }
  return result
}

import { toOldMusicInfo } from '@/utils'
import music, { findMusic } from '@/utils/musicSdk'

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
  const result: CommentSourceItem[] = [{ source: musicInfo.source, musicInfo }]
  try {
    const matches = await findMusic(musicInfo)
    for (const m of matches) {
      if (!m?.source || m.source == musicInfo.source || m.source == 'local') continue
      if (result.some(x => x.source == m.source)) continue
      result.push({ source: m.source, musicInfo: m })
    }
  } catch (err) {
    console.log('comment sources find failed', err)
  }
  return result
}

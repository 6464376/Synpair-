import { toast } from '@/utils/tools'

const MAX_CONSECUTIVE_FAILED_SKIP = 5

let consecutiveFailedSkip = 0
let lastCountedSongId = ''

/**
 * 播放失败连续跳歌护栏：连续 5 首播放失败就弹提示并暂停，
 * 避免「自动下一首 → 又失败 → 再下一首」无限循环一直往下跳。
 */
export const resetFailedSkipCount = () => {
  if (consecutiveFailedSkip === 0) return
  consecutiveFailedSkip = 0
  lastCountedSongId = ''
}

export const guardFailedSkip = async(songId?: string): Promise<boolean> => {
  if (songId && songId === lastCountedSongId) {
    return false
  }
  lastCountedSongId = songId ?? ''
  consecutiveFailedSkip++

  if (consecutiveFailedSkip < MAX_CONSECUTIVE_FAILED_SKIP) return false

  consecutiveFailedSkip = 0
  lastCountedSongId = ''
  toast('连续多首播放失败，已自动暂停', 'long')

  const { pause } = await import('./player')
  await pause()
  return true
}

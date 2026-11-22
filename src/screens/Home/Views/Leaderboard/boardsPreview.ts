/**
 * 排行榜卡片上的「前三首」预览
 *
 * 参考图里每张榜单卡都带前三首歌名。榜单列表接口只返回名字，
 * 所以这里按需（进入排行榜后）为每张卡拉一页数据、取前三首缓存起来，
 * 限制并发，避免一次性打爆音源接口。
 */
import { getListDetail } from '@/core/leaderboard'

const cache = new Map<string, string[]>()
const listeners = new Set<() => void>()
const queue: string[] = []
const pending = new Set<string>()
let running = 0
const CONCURRENCY = 3
const MAX_BOARDS = 24

const emit = () => {
  listeners.forEach(fn => { fn() })
}

export const getBoardPreview = (id: string) => cache.get(id)

export const subscribeBoardPreview = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

const pump = () => {
  while (running < CONCURRENCY && queue.length) {
    const id = queue.shift()!
    running++
    void getListDetail(id, 1)
      .then(result => {
        cache.set(id, result.list.slice(0, 3).map(m => m.name))
      })
      .catch(() => {
        // 失败就留空，卡片里不展示歌曲行，不影响其它榜单
        cache.set(id, [])
      })
      .finally(() => {
        running--
        pending.delete(id)
        emit()
        pump()
      })
  }
}

export const requestBoardPreview = (id: string) => {
  if (cache.has(id) || pending.has(id)) return
  if (pending.size >= MAX_BOARDS) return
  pending.add(id)
  queue.push(id)
  pump()
}

/**
 * 一次性清理：已下线的「每日精选」
 *
 * 1.4 / 1.5 期间每日精选会真的生成一个「每日精选 · M/D」歌单塞进资料库，
 * 1.6 之后改成页内列表，残留的旧歌单还留在一些人的列表里。
 * 功能现在整块删掉了，这里把历史残留清掉（只删 id 以 daily_mix_ 开头的），
 * 再顺手删掉两个已经没人读的存储键。
 *
 * 只在本机做，跑一次就够；失败也不影响启动，下次启动会再试。
 */
import { getUserLists, userListsRemove } from '@/utils/listManage'
import { removeDataMultiple } from '@/plugins/storage'
import { log } from '@/utils/log'

const LEGACY_LIST_PREFIX = 'daily_mix_'
const LEGACY_KEYS = ['synpair_daily_mix', 'synpair_daily_mix_tracks']

export const cleanupLegacyDailyMix = async(): Promise<void> => {
  try {
    const lists = await getUserLists()
    const stale = lists.filter(l => l.id.startsWith(LEGACY_LIST_PREFIX)).map(l => l.id)
    if (stale.length) userListsRemove(stale)
    await removeDataMultiple(LEGACY_KEYS)
  } catch (err: any) {
    log.featureWarn(`清理旧每日精选失败：${err?.message ?? err}`)
  }
}

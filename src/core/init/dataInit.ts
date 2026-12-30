// import { getPlayInfo } from '@/utils/data'
// import { log } from '@/utils/log'
import { init as musicSdkInit } from '@/utils/musicSdk'
import { getUserLists, setUserList } from '@/core/list'
import { setNavActiveId } from '../common'
import { getViewPrevState } from '@/utils/data'
import { bootLog } from '@/utils/bootLog'
import { getDislikeInfo, setDislikeInfo } from '@/core/dislikeList'
import { restore as restorePlayStat } from '@/store/playStat/action'
import { initIpLocation } from '@/core/ipLocation'
import { initPlayHistory } from '@/core/playHistory'
import { getData } from '@/plugins/storage'
import { storageDataPrefix } from '@/config/constant'
import { unlink } from '@/utils/fs'
import { TEMP_FILE_PATH } from '@/utils/tools'
// import { play, playList } from '../player/player'

// const initPrevPlayInfo = async(appSetting: LX.AppSetting) => {
//   const info = await getPlayInfo()
//   global.lx.restorePlayInfo = null
//   if (!info?.listId || info.index < 0) return
//   const list = await getListMusics(info.listId)
//   if (!list[info.index]) return
//   global.lx.restorePlayInfo = info
//   await playList(info.listId, info.index)

//   if (appSetting['player.startupAutoPlay']) setTimeout(play)
// }

export default async(appSetting: LX.AppSetting) => {
  // await Promise.all([
  //   initUserApi(), // 自定义API
  // ]).catch(err => log.error(err))
  void musicSdkInit() // 初始化音乐sdk
  bootLog('User list init...')
  setUserList(await getUserLists()) // 获取用户列表
  setDislikeInfo(await getDislikeInfo()) // 获取不喜欢列表
  // 加载听歌统计数据（定制版 Synpair 功能）
  const playStat = await getData<LX.PlayStat.PlayStatState>(storageDataPrefix.playStat).catch(() => null)
  if (playStat) restorePlayStat(playStat)
  // 异步反查 IP 归属地，供年度报告展示听歌城市（不阻塞启动）
  void initIpLocation()
  // 加载最近播放记录（定制版：现在就想听页面的「最近播放」）
  await initPlayHistory().catch(() => {})
  bootLog('User list inited.')
  setNavActiveId((await getViewPrevState()).id)
  void unlink(TEMP_FILE_PATH)
  // await initPrevPlayInfo(appSetting).catch(err => log.error(err)) // 初始化上次的歌曲播放信息
}

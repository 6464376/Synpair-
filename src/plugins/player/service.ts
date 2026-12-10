/* eslint-disable @typescript-eslint/no-misused-promises */
import TrackPlayer, { State as TPState, Event as TPEvent } from 'react-native-track-player'
// import { store } from '@/store'
// import { action as playerAction, STATUS } from '@/store/modules/player'
import { isTempId, isEmpty } from './utils'
// import { play as lrcPlay, pause as lrcPause } from '@/core/lyric'
import { exitApp, updateSetting } from '@/core/common'
import { getCurrentTrackId } from './playList'
import { collectMusic, pause, play, playNext, playPrev, uncollectMusic } from '@/core/player/player'
import { getListMusics } from '@/core/list'
import { LIST_IDS } from '@/config/constant'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { checkDesktopLyricOverlayPermission, hideDesktopLyric, showDesktopLyric, toggleDesktopLyricLock } from '@/core/desktopLyric'
import { toast } from '@/utils/tools'
import { formatError, log } from '@/utils/log'

let isInitialized = false
let lastPlaybackState: string | null = null

const stateName = (state: unknown) => {
  for (const [name, value] of Object.entries(TPState)) {
    if (value === state) return name
  }
  return String(state ?? 'Unknown')
}

/** 远程命令统一留痕：收到、执行结果和失败原因都必须能在后台日志里还原。 */
const runRemoteCommand = async(
  name: string,
  action: () => void | Promise<void>,
  expectedStates?: TPState[],
) => {
  log.media(`[媒体控制·JS] 收到${name}命令`)
  try {
    await action()
    const state = await TrackPlayer.getState()
    log.media(`[媒体控制·JS] ${name}命令已执行，播放器状态=${stateName(state)}`)
    if (expectedStates && !expectedStates.includes(state)) {
      log.mediaWarn(`[媒体控制·JS] ${name}命令后状态异常：期望 ${expectedStates.map(stateName).join('/')}，实际 ${stateName(state)}`)
    }
  } catch (err) {
    log.mediaError(formatError(err, `[媒体控制·JS] ${name}命令执行失败`))
  }
}

// let retryTrack: LX.Player.Track | null = null
// let retryGetUrlId: string | null = null
// let retryGetUrlNum = 0
// let errorTime = 0
// let prevDuration = 0
// let isPlaying = false

// 销毁播放器并退出
const handleExitApp = async(reason: string) => {
  global.lx.isPlayedStop = false
  exitApp(reason)
}


const registerPlaybackService = async() => {
  if (isInitialized) return

  log.media('[媒体控制·JS] 远程事件监听已注册')
  TrackPlayer.addEventListener(TPEvent.RemotePlay, () => {
    void runRemoteCommand('播放', play)
  })

  TrackPlayer.addEventListener(TPEvent.RemotePause, () => {
    void runRemoteCommand('暂停', pause, [TPState.Paused])
  })

  TrackPlayer.addEventListener(TPEvent.RemoteNext, () => {
    void runRemoteCommand('下一首', playNext)
  })

  TrackPlayer.addEventListener(TPEvent.RemotePrevious, () => {
    void runRemoteCommand('上一首', playPrev)
  })

  /**
   * 通知栏自定义按钮（收藏 / 桌面歌词 / 歌词锁定）
   * 原生侧 MusicService 收到 PendingIntent 后 emit 这个事件。
   */
  TrackPlayer.addEventListener('remote-custom-action' as TPEvent, (data: any) => {
    const action = data?.action
    if (action == 'love') {
      const info = playerState.playMusicInfo.musicInfo
      if (!info) return
      const music = 'progress' in info ? info.metadata.musicInfo : info
      if (music.source == 'local') {
        toast('本地歌曲不支持收藏')
        return
      }
      void getListMusics(LIST_IDS.LOVE).then(list => {
        const loved = list.some(item => item.id == music.id)
        if (loved) uncollectMusic()
        else collectMusic()
        toast(loved ? '已取消收藏' : '已收藏')
      }).catch(err => {
        toast('收藏失败，可以到 App 里再试一次')
        log.featureError(`通知栏收藏失败：${err?.message ?? err}`)
      })
    } else if (action == 'desktopLyric') {
      const enable = !settingState.setting['desktopLyric.enable']
      if (enable) {
        void checkDesktopLyricOverlayPermission().then(async() => { await showDesktopLyric() }).then(() => {
          updateSetting({ 'desktopLyric.enable': true })
          toast('桌面歌词已开启')
        }).catch(() => {
          toast('需要悬浮窗权限，请到 App 内开启')
        })
      } else {
        void hideDesktopLyric()
        updateSetting({ 'desktopLyric.enable': false })
        toast('桌面歌词已关闭')
      }
    } else if (action == 'lockLyric') {
      if (!settingState.setting['desktopLyric.enable']) {
        toast('桌面歌词还没开启')
        return
      }
      const next = !settingState.setting['desktopLyric.isLock']
      void toggleDesktopLyricLock(next).then(() => {
        updateSetting({ 'desktopLyric.isLock': next })
        toast(next ? '桌面歌词已锁定' : '桌面歌词已解锁')
      }).catch(err => {
        toast('操作失败，可以到 App 里再试一次')
        log.featureError(`通知栏歌词锁定失败：${err?.message ?? err}`)
      })
    }
  })

  TrackPlayer.addEventListener(TPEvent.RemoteStop, () => {
    log.media('[媒体控制·JS] 收到停止并退出命令')
    void handleExitApp('Remote Stop')
  })

  // TrackPlayer.addEventListener(TPEvent.RemoteDuck, async({ permanent, paused, ducking }) => {
  //   console.log('remote-duck')
  //   if (paused) {
  //     store.dispatch(playerAction.setStatus({ status: STATUS.pause, text: '已暂停' }))
  //     lrcPause()
  //   } else {
  //     store.dispatch(playerAction.setStatus({ status: STATUS.playing, text: '播放中...' }))
  //     TrackPlayer.getPosition().then(position => {
  //       lrcPlay(position * 1000)
  //     })
  //   }
  // })

  TrackPlayer.addEventListener(TPEvent.PlaybackError, async(err: any) => {
    log.playerError(formatError(err, '原生播放器错误'))
    global.app_event.error()
    global.app_event.playerError()
  })

  TrackPlayer.addEventListener(TPEvent.RemoteSeek, async({ position }) => {
    log.media(`[媒体控制·JS] 收到跳转进度命令：${position}s`)
    global.app_event.setProgress(position as number)
  })

  TrackPlayer.addEventListener(TPEvent.PlaybackState, async info => {
    const currentState = stateName(info.state)
    if (lastPlaybackState !== currentState) {
      lastPlaybackState = currentState
      log.media(`[媒体控制·JS] 播放状态变为 ${currentState}，trackId=${global.lx.playerTrackId || '无'}`)
    }
    if (global.lx.gettingUrlId || isTempId()) return
    // let currentIsPlaying = false

    switch (info.state) {
      case TPState.None:
        // console.log('state', 'State.NONE')
        break
      case TPState.Ready:
      case TPState.Stopped:
      case TPState.Paused:
        global.app_event.playerPause()
        global.app_event.pause()
        break
      case TPState.Playing:
        global.app_event.playerPlaying()
        global.app_event.play()
        break
      case TPState.Buffering:
        global.app_event.pause()
        global.app_event.playerWaiting()
        break
      case TPState.Connecting:
        global.app_event.playerLoadstart()
        break
      default:
        // console.log('playback-state', info)
        break
    }
    if (global.lx.isPlayedStop) return handleExitApp('Timeout Exit')

    // console.log('currentIsPlaying', currentIsPlaying, global.lx.playInfo.isPlaying)
    // void updateMetaData(global.lx.store_playMusicInfo.musicInfo, currentIsPlaying)
  })
  TrackPlayer.addEventListener(TPEvent.PlaybackTrackChanged, async info => {
    log.media(`[媒体控制·JS] 曲目切换事件：track=${info.track ?? '无'}，nextTrack=${info.nextTrack ?? '无'}`)
    global.lx.playerTrackId = await getCurrentTrackId()
    if (info.track == null) return
    if (global.lx.isPlayedStop) return handleExitApp('Timeout Exit')

    // console.log('global.lx.playerTrackId====>', global.lx.playerTrackId)
    if (isEmpty()) {
      // console.log('====TEMP PAUSE====')
      await TrackPlayer.pause()
      global.app_event.playerPause()
      global.app_event.pause()
      global.app_event.playerEnded()
      global.app_event.playerEmptied()
      // if (retryTrack) {
      //   if (retryTrack.musicId == retryGetUrlId) {
      //     if (++retryGetUrlNum > 1) {
      //       store.dispatch(playerAction.playNext(true))
      //       retryGetUrlId = null
      //       retryTrack = null
      //       return
      //     }
      //   } else {
      //     retryGetUrlId = retryTrack.musicId
      //     retryGetUrlNum = 0
      //   }
      //   store.dispatch(playerAction.refreshMusicUrl(global.lx.playInfo.currentPlayMusicInfo, errorTime))
      // } else {
      //   store.dispatch(playerAction.playNext(true))
      // }
    }
  //   // if (!info.nextTrack) return
  //   // if (info.track) {
  //   //   const track = info.track.substring(0, info.track.lastIndexOf('__//'))
  //   //   const nextTrack = info.track.substring(0, info.nextTrack.lastIndexOf('__//'))
  //   //   console.log(nextTrack, track)
  //   //   if (nextTrack == track) return
  //   // }
  //   // const track = await TrackPlayer.getTrack(info.nextTrack)
  //   // if (!track) return
  //   // let newTrack
  //   // if (track.url == defaultUrl) {
  //   //   TrackPlayer.pause().then(async() => {
  //   //     isRefreshUrl = true
  //   //     retryGetUrlId = track.id
  //   //     retryGetUrlNum = 0
  //   //     try {
  //   //       newTrack = await updateTrackUrl(track)
  //   //       console.log('++++newTrack++++', newTrack)
  //   //     } catch (error) {
  //   //       console.log('error', error)
  //   //       if (error.message != '跳过播放') TrackPlayer.skipToNext()
  //   //       isRefreshUrl = false
  //   //       retryGetUrlId = null
  //   //       return
  //   //     }
  //   //     retryGetUrlId = null
  //   //     isRefreshUrl = false
  //   //     console.log(await TrackPlayer.getQueue(), null, 2)
  //   //     await TrackPlayer.play()
  //   //   })
  //   // }
  //   // store.dispatch(playerAction.playNext())
  })
  // TrackPlayer.addEventListener('playback-queue-ended', async info => {
  //   // console.log('playback-queue-ended', info)
  //   store.dispatch(playerAction.playNext())
  //   // if (!info.nextTrack) return
  //   // const track = await TrackPlayer.getTrack(info.nextTrack)
  //   // if (!track) return
  //   // // if (track.url == defaultUrl) {
  //   // //   TrackPlayer.pause()
  //   // //   getMusicUrl(track.original).then(url => {
  //   // //     TrackPlayer.updateMetadataForTrack(info.nextTrack, {
  //   // //       url,
  //   // //     })
  //   // //     TrackPlayer.play()
  //   // //   })
  //   // // }
  //   // if (!track.artwork) {
  //   //   getMusicPic(track.original).then(url => {
  //   //     console.log(url)
  //   //     TrackPlayer.updateMetadataForTrack(info.nextTrack, {
  //   //       artwork: url,
  //   //     })
  //   //   })
  //   // }
  // })
  // TrackPlayer.addEventListener('playback-destroy', async() => {
  //   console.log('playback-destroy')
  //   store.dispatch(playerAction.destroy())
  // })
  isInitialized = true
}


export default () => {
  if (global.lx.playerStatus.isRegisteredService) return
  console.log('handle registerPlaybackService...')
  TrackPlayer.registerPlaybackService(() => registerPlaybackService)
  global.lx.playerStatus.isRegisteredService = true
}

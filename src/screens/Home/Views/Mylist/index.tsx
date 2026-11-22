import { useEffect, useState } from 'react'
import MusicList from './MusicList'
import MyList from './MyList'
import DownloadedSongs from './DownloadedSongs'
import type { InitState as CommonState } from '@/store/common/state'
import { setHomePagerLock } from '@/core/homePager'

/**
 * 资料库（Synpair）
 *
 * 以前这里是一个左滑抽屉，抽屉里放歌单、抽屉外放歌曲列表，
 * 既跟洛雪原版一样，又容易和首页左右滑动打架。
 * 现在改成整页两层：
 *  - 第一层：资料库首页（播放列表 / 其他 / 歌单备份），对齐参考图
 *  - 第二层：点进某个歌单后展示歌曲列表，左上角圆形返回
 */
export default () => {
  const [opened, setOpened] = useState(false)
  const [downloads, setDownloads] = useState(false)

  useEffect(() => {
    // 二级界面打开时锁住首页左右滑动，避免一划就把整页切走
    setHomePagerLock(opened || downloads)
    return () => { setHomePagerLock(false) }
  }, [opened, downloads])

  useEffect(() => {
    // 兼容旧调用：要求“打开资料库”时回到资料库首页
    const handleShow = () => { setOpened(false); setDownloads(false) }
    const handleNavChange = (id: CommonState['navActiveId']) => {
      if (id !== 'nav_love') { setOpened(false); setDownloads(false) }
    }
    global.app_event.on('changeLoveListVisible', handleShow)
    global.state_event.on('navActiveIdUpdated', handleNavChange)
    return () => {
      global.app_event.off('changeLoveListVisible', handleShow)
      global.state_event.off('navActiveIdUpdated', handleNavChange)
    }
  }, [])

  return downloads
    ? <DownloadedSongs onBack={() => { setDownloads(false) }} />
    : opened
      ? <MusicList onBack={() => { setOpened(false) }} />
      : <MyList onOpenList={() => { setOpened(true) }} onOpenDownloads={() => { setDownloads(true) }} />
}

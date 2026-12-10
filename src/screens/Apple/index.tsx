import { useCallback, useEffect, useRef, type ComponentRef } from 'react'
import { View } from 'react-native'
import PagerView from 'react-native-pager-view'

import StatusBar from '@/components/common/StatusBar'
import AppleMusicMiniPlayer from '@/components/player/AppleMusicMiniPlayer'
import AppleMusicTabBar from '@/components/common/AppleMusicTabBar'
import commonState, { type InitState as CommonState } from '@/store/common/state'
import { setNavActiveId } from '@/core/common'
import { createStyle } from '@/utils/tools'

import ListenNow from './screens/ListenNow'
import Browse from './screens/Browse'
import Library from './screens/Library'
import Search from './screens/Search'
import Settings from './screens/Settings'

/** Apple Music 五栏顺序（与界面一 NAV_ORDER 一致，复用 nav id 便于核心层复用） */
const NAV_ORDER = ['nav_songlist', 'nav_top', 'nav_love', 'nav_search', 'nav_setting'] as const
const viewMap: Record<string, number> = {
  nav_songlist: 0,
  nav_top: 1,
  nav_love: 2,
  nav_search: 3,
  nav_setting: 4,
}

/**
 * 界面二：Apple Music 风格主界面（完全独立的组件树，不复用界面一的页面）。
 * 结构：透明状态栏 + 五栏 PagerView（每页自带大标题/内容）+ 底部 mini 播放条 + 标准 Tab Bar。
 */
export default () => {
  const pagerViewRef = useRef<ComponentRef<typeof PagerView>>(null)
  const activeIndexRef = useRef(viewMap[commonState.navActiveId] ?? 0)

  const onPageSelected = useCallback(({ nativeEvent }: { nativeEvent: { position: number } }) => {
    activeIndexRef.current = nativeEvent.position
    const id = NAV_ORDER[activeIndexRef.current]
    if (id && id !== commonState.navActiveId) setNavActiveId(id)
  }, [])

  useEffect(() => {
    const handleUpdate = (id: CommonState['navActiveId']) => {
      const index = viewMap[id]
      if (index == null || activeIndexRef.current === index) return
      activeIndexRef.current = index
      pagerViewRef.current?.setPageWithoutAnimation(index)
    }
    global.state_event.on('navActiveIdUpdated', handleUpdate)
    return () => {
      global.state_event.off('navActiveIdUpdated', handleUpdate)
    }
  }, [])

  return (
    <>
      <StatusBar />
      <PagerView
        ref={pagerViewRef}
        initialPage={activeIndexRef.current}
        offscreenPageLimit={1}
        onPageSelected={onPageSelected}
        scrollEnabled={false}
        style={styles.pager}
      >
        <View key="nav_songlist" collapsable={false} style={styles.page}><ListenNow /></View>
        <View key="nav_top" collapsable={false} style={styles.page}><Browse /></View>
        <View key="nav_love" collapsable={false} style={styles.page}><Library /></View>
        <View key="nav_search" collapsable={false} style={styles.page}><Search /></View>
        <View key="nav_setting" collapsable={false} style={styles.page}><Settings /></View>
      </PagerView>
      <AppleMusicMiniPlayer />
      <AppleMusicTabBar />
    </>
  )
}

const styles = createStyle({
  pager: {
    flex: 1,
    overflow: 'hidden',
  },
  page: {
    flex: 1,
  },
})

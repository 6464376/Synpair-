import { memo, useState, useRef, useMemo, useEffect } from 'react'
import { View, AppState, Text, TouchableOpacity, StyleSheet } from 'react-native'

import Header from './components/Header'
// import Aside from './components/Aside'
// import Main from './components/Main'
import Player from './Player'
import PagerView, { type PagerViewOnPageSelectedEvent } from 'react-native-pager-view'
import Pic from './Pic'
import Lyric from './Lyric'
import CoverBackground from '../components/CoverBackground'
import BackgroundModeBtn from '../components/BackgroundModeBtn'
import FullscreenLyric from '../components/FullscreenLyric'
import { Icon } from '@/components/common/Icon'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import commonState, { type InitState as CommonState } from '@/store/common/state'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'
import { useParallaxColors } from '@/theme/parallaxColors'
import type { CoverBackgroundMode } from '../components/CoverBackground'
// import { useTheme } from '@/store/theme/hook'

const LyricPage = ({ activeIndex }: { activeIndex: number }) => {
  const initedRef = useRef(false)
  const lyric = useMemo(() => <Lyric />, [])
  switch (activeIndex) {
    // case 3:
    case 1:
      if (!initedRef.current) initedRef.current = true
      return lyric
    default:
      return initedRef.current ? lyric : null
  }
  // return activeIndex == 0 || activeIndex == 1 ? setting : null
}

const TouchableBtn = ({ label, icon, onPress }: { label: string, icon: string, onPress: () => void }) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      style={[styles2.btn, { backgroundColor: c.fill, borderColor: c.separator }]}
      activeOpacity={0.6}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Icon name={icon} size={13} color={c.label2} />
      <Text style={[styles2.text, { color: c.label }]}>{label}</Text>
    </TouchableOpacity>
  )
}

// global.iskeep = false
export default memo(({ componentId }: { componentId: string }) => {
  // const theme = useTheme()
  const playerBgMode = useSettingValue('playDetail.playerBackgroundMode') ?? 'none'
  const lyricBgMode = useSettingValue('playDetail.lyricBackgroundMode') ?? 'none'
  const [pageIndex, setPageIndex] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const showLyricRef = useRef(false)
  const pagerViewRef = useRef<PagerView>(null)

  const setPlayerBg = (v: CoverBackgroundMode) => { updateSetting({ 'playDetail.playerBackgroundMode': v }) }
  const setLyricBg = (v: CoverBackgroundMode) => { updateSetting({ 'playDetail.lyricBackgroundMode': v }) }

  const showLyricPage = () => {
    pagerViewRef.current?.setPage(1)
  }

  const onPageSelected = ({ nativeEvent }: PagerViewOnPageSelectedEvent) => {
    setPageIndex(nativeEvent.position)
    showLyricRef.current = nativeEvent.position == 1
    if (showLyricRef.current) {
      screenkeepAwake()
    } else {
      screenUnkeepAwake()
    }
  }

  useEffect(() => {
    let appstateListener = AppState.addEventListener('change', (state) => {
      switch (state) {
        case 'active':
          if (showLyricRef.current && !commonState.componentIds.comment) screenkeepAwake()
          break
        case 'background':
          screenUnkeepAwake()
          // 退出到后台时关闭全屏歌词，避免从灵动岛/多任务重进后仍停留在全屏歌词横屏，
          // 而全屏歌词返回保护锁又处于 active，导致返回键被吞、界面卡死。
          setIsFullscreen(false)
          break
      }
    })

    const handleComponentIdsChange = (ids: CommonState['componentIds']) => {
      if (ids.comment) screenUnkeepAwake()
      else if (AppState.currentState == 'active') screenkeepAwake()
    }

    global.state_event.on('componentIdsUpdated', handleComponentIdsChange)

    return () => {
      global.state_event.off('componentIdsUpdated', handleComponentIdsChange)
      appstateListener.remove()
      screenUnkeepAwake()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 当前页对应的背景模式（播放器页 / 歌词页各自独立）
  const currentBgMode = pageIndex === 1 ? lyricBgMode : playerBgMode

  return (
    <View style={styles.root}>
      {/* 封面背景铺满整个播放页（含顶部 Header 区域），避免浅色主题下 Header 露白、与下方割裂 */}
      <CoverBackground mode={currentBgMode} />
      <Header componentId={componentId} />
      <View style={styles.container}>
        <PagerView
          ref={pagerViewRef}
          initialPage={0}
          onPageSelected={onPageSelected}
          // onPageScrollStateChanged={onPageScrollStateChanged}
          style={styles.pagerView}
        >
          {/* 播放器页：顶部背景按钮 */}
          <View collapsable={false} style={styles.pageWrap}>
            <View style={styles.toolbar}>
              <BackgroundModeBtn value={playerBgMode} onChange={setPlayerBg} />
            </View>
            <Pic componentId={componentId} onShowLyric={showLyricPage} />
          </View>
          {/* 歌词页：顶部「全屏 / 背景」按钮 */}
          <View collapsable={false} style={styles.pageWrap}>
            <View style={styles.toolbar}>
              <BackgroundModeBtn value={lyricBgMode} onChange={setLyricBg} />
              <TouchableBtn label="全屏歌词" icon="lyric-on" onPress={() => { setIsFullscreen(true) }} />
            </View>
            <LyricPage activeIndex={pageIndex} />
          </View>
        </PagerView>
        {/* <View style={styles.pageIndicator} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pageIndicator}>
          <View style={{ ...styles.pageIndicatorItem, backgroundColor: pageIndex == 0 ? theme['c-primary-light-100-alpha-700'] : theme['c-primary-alpha-900'] }}></View>
          <View style={{ ...styles.pageIndicatorItem, backgroundColor: pageIndex == 1 ? theme['c-primary-light-100-alpha-700'] : theme['c-primary-alpha-900'] }}></View>
        </View> */}
        <Player />
      </View>
      <FullscreenLyric visible={isFullscreen} onClose={() => { setIsFullscreen(false) }} />
    </View>
  )
})

const styles = createStyle({
  root: {
    flex: 1,
    position: 'relative',
  },
  container: {
    flex: 1,
    flexDirection: 'column',
  },
  pagerView: {
    flex: 1,
  },
  pageWrap: {
    flex: 1,
    position: 'relative',
  },
  toolbar: {
    position: 'absolute',
    top: 6,
    left: 14,
    right: 14,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // pageIndicator: {
  //   flex: 0,
  //   flexDirection: 'row',
  //   justifyContent: 'center',
  //   paddingTop: 10,
  //   // backgroundColor: 'rgba(0,0,0,0.1)',
  // },
  // pageIndicatorItem: {
  //   height: 3,
  //   width: '5%',
  //   marginLeft: 2,
  //   marginRight: 2,
  //   borderRadius: 2,
  // },
})

const styles2 = StyleSheet.create({
  btn: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  text: {
    fontSize: 11.5,
    fontWeight: '600',
  },
})

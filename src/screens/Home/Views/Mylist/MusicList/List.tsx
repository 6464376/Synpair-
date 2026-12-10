import { playList } from '@/core/player/player'
import { useMemo, useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react'
import { Animated, type FlatList, View, type NativeScrollEvent, type NativeSyntheticEvent, type FlatListProps } from 'react-native'

import listState from '@/store/list/state'
import playerState from '@/store/player/state'
import { getListPosition, getListPrevSelectId, saveListPosition } from '@/utils/data'
// import { useMusicList } from '@/store/list/hook'
import { getListMusics, setActiveList } from '@/core/list'
import ListItem, { ITEM_HEIGHT } from './ListItem'
import { createStyle, getRowInfo } from '@/utils/tools'
import { usePlayInfo, usePlayMusicInfo } from '@/store/player/hook'
import type { Position } from './ListMenu'
import type { SelectMode } from './MultipleModeBar'
import { useActiveListId } from '@/store/list/hook'
import { useSettingValue } from '@/store/setting/hook'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'
import { useGlassScrollBar } from '@/components/common/GlassScrollBar'
import { useCardGlass } from '@/components/common/ListGlassCard'
import ScrollFold, { FOLD_PRESET } from '@/components/common/ScrollFold'
import { accentForIndex, solidCardColor } from '@/theme/cardColors'
import { useTheme } from '@/store/theme/hook'
import { useScrollBoundaryBounce } from '@/utils/scrollBounce'

type FlatListType = FlatListProps<LX.Music.MusicInfo>

const FOLD = FOLD_PRESET.list
// Animated.FlatList 会把 ref 转发到真实 FlatList 实例，scrollToIndex 等方法照常可用；
// 只有 animated component 才会 attach Animated.event，原生驱动必须用它。
const AnimatedFlatList = Animated.FlatList


export interface ListProps {
  onShowMenu: (musicInfo: LX.Music.MusicInfo, index: number, position: Position) => void
  onMuiltSelectMode: () => void
  onSelectAll: (isAll: boolean) => void
}
export interface ListType {
  setIsMultiSelectMode: (isMultiSelectMode: boolean) => void
  setSelectMode: (mode: SelectMode) => void
  selectAll: (isAll: boolean) => void
  getSelectedList: () => LX.List.ListMusics
  scrollToInfo: (info: LX.Music.MusicInfo) => void
  scrollToTop: () => void
}

const usePlayIndex = () => {
  const activeListId = useActiveListId()
  const playMusicInfo = usePlayMusicInfo()
  const playInfo = usePlayInfo()

  const playIndex = useMemo(() => {
    return playMusicInfo.listId == activeListId ? playInfo.playIndex : -1
  }, [activeListId, playInfo.playIndex, playMusicInfo.listId])

  return playIndex
}


const List = forwardRef<ListType, ListProps>(({ onShowMenu, onMuiltSelectMode, onSelectAll }, ref) => {
  // const t = useI18n()
  const flatListRef = useRef<FlatList>(null)
  const [currentList, setList] = useState<LX.List.ListMusics>([])
  const listFirstScrollRef = useRef(false)
  const isMultiSelectModeRef = useRef(false)
  const selectModeRef = useRef<SelectMode>('single')
  const prevSelectIndexRef = useRef(-1)
  const [selectedList, setSelectedList] = useState<LX.List.ListMusics>([])
  const selectedListRef = useRef<LX.List.ListMusics>([])
  const currentListIdRef = useRef('')
  const waitJumpListPositionRef = useRef(false)
  const rowInfo = useRef(getRowInfo())
  const isShowAlbumName = useSettingValue('list.isShowAlbumName')
  const isShowInterval = useSettingValue('list.isShowInterval')
  const bottomScrollPadding = useBottomScrollPadding()
  const { isDark } = useTheme()
  // 划到顶 / 到底轻轻弹一下（边界回弹）
  const { bounceY, onScrollEndDrag, onMomentumScrollEnd } = useScrollBoundaryBounce()
  // 整份列表只订阅一次玻璃配色，传给每一行，避免几十行各挂主题/设置订阅
  const cardGlass = useCardGlass()
  // 滚动位置：由 Animated.event(useNativeDriver: true) 驱动，折叠插值全部跑在
  // 原生 UI 线程，滚动帧不再逐帧过 JS 桥
  const scrollY = useRef(new Animated.Value(0)).current
  // console.log('render music list')

  useImperativeHandle(ref, () => ({
    setIsMultiSelectMode(isMultiSelectMode) {
      isMultiSelectModeRef.current = isMultiSelectMode
      if (!isMultiSelectMode) {
        prevSelectIndexRef.current = -1
        handleUpdateSelectedList([])
      }
    },
    setSelectMode(mode) {
      selectModeRef.current = mode
    },
    selectAll(isAll) {
      let list: LX.List.ListMusics
      if (isAll) {
        list = [...currentList]
      } else {
        list = []
      }
      selectedListRef.current = list
      setSelectedList(list)
    },
    getSelectedList() {
      return selectedListRef.current
    },
    scrollToInfo(info) {
      void getListMusics(listState.activeListId).then((list) => {
        const index = list.findIndex(m => m.id == info.id)
        if (index < 0) return
        flatListRef.current?.scrollToIndex({ index: Math.floor(index / (rowInfo.current.rowNum ?? 1)), viewPosition: 0.3, animated: true })
      })
    },
    scrollToTop() {
      flatListRef.current?.scrollToOffset({
        offset: 0,
        animated: true,
      })
    },
  }))

  useEffect(() => {
    let isUpdateingList = true
    const updateList = (id: string) => {
      if (currentListIdRef.current == id) return
      isUpdateingList = true
      setList([])
      currentListIdRef.current = id
      void Promise.all([getListMusics(id), getListPosition(id)]).then(([list, position]) => {
        requestAnimationFrame(() => {
          if (currentListIdRef.current != id) return
          selectedListRef.current = []
          setSelectedList([])
          setList([...list])
          requestAnimationFrame(() => {
            isUpdateingList = false
            listFirstScrollRef.current = true
            if (waitJumpListPositionRef.current) {
              waitJumpListPositionRef.current = false
              if (playerState.playMusicInfo.listId == id && playerState.playInfo.playIndex > -1) {
                try {
                  flatListRef.current?.scrollToIndex({ index: Math.floor(playerState.playInfo.playIndex / (rowInfo.current.rowNum ?? 1)), viewPosition: 0.3, animated: false })
                  return
                } catch {}
              }
            }
            flatListRef.current?.scrollToOffset({ offset: position, animated: false })
          })
        })
      })
    }
    const handleChange = (ids: string[]) => {
      if (!ids.includes(listState.activeListId)) return
      const id = listState.activeListId
      void getListMusics(id).then((list) => {
        if (currentListIdRef.current != id) return
        selectedListRef.current = []
        setSelectedList([])
        setList([...list])
      })
    }

    const handleJumpPosition = () => {
      requestAnimationFrame(() => {
        const listId = playerState.playMusicInfo.listId
        if (!listId) return
        if (listId != listState.activeListId) {
          setActiveList(listId)
          if (currentListIdRef.current != listId) waitJumpListPositionRef.current = true
        } else if (playerState.playInfo.playIndex > -1) {
          if (isUpdateingList) waitJumpListPositionRef.current = true
          else {
            try {
              flatListRef.current?.scrollToIndex({ index: Math.floor(playerState.playInfo.playIndex / (rowInfo.current.rowNum ?? 1)), viewPosition: 0.3, animated: true })
            } catch {}
          }
        }
      })
    }
    if (global.lx.jumpMyListPosition) {
      global.lx.jumpMyListPosition = false
      if (playerState.playMusicInfo.listId) {
        waitJumpListPositionRef.current = true
        updateList(playerState.playMusicInfo.listId)
      } else void getListPrevSelectId().then(updateList)
    } else void getListPrevSelectId().then(updateList)

    global.state_event.on('mylistToggled', updateList)
    global.app_event.on('myListMusicUpdate', handleChange)
    global.app_event.on('jumpListPosition', handleJumpPosition)

    return () => {
      global.state_event.off('mylistToggled', updateList)
      global.app_event.off('myListMusicUpdate', handleChange)
      global.app_event.off('jumpListPosition', handleJumpPosition)
    }
  }, [])

  const activeIndex = usePlayIndex()
  const handlePlay = (index: number) => {
    void playList(listState.activeListId, index)
  }

  const handleUpdateSelectedList = (newList: LX.List.ListMusics) => {
    if (selectedListRef.current.length && newList.length == currentList.length) onSelectAll(true)
    else if (selectedListRef.current.length == currentList.length) onSelectAll(false)
    selectedListRef.current = newList
    setSelectedList(newList)
  }
  const handleSelect = (item: LX.Music.MusicInfo, pressIndex: number) => {
    let newList: LX.List.ListMusics
    if (selectModeRef.current == 'single') {
      prevSelectIndexRef.current = pressIndex
      const index = selectedListRef.current.indexOf(item)
      if (index < 0) {
        newList = [...selectedListRef.current, item]
      } else {
        newList = [...selectedListRef.current]
        newList.splice(index, 1)
      }
    } else {
      if (selectedListRef.current.length) {
        const prevIndex = prevSelectIndexRef.current
        const currentIndex = pressIndex
        if (prevIndex == currentIndex) {
          newList = []
        } else if (currentIndex > prevIndex) {
          newList = currentList.slice(prevIndex, currentIndex + 1)
        } else {
          newList = currentList.slice(currentIndex, prevIndex + 1)
          newList.reverse()
        }
      } else {
        newList = [item]
        prevSelectIndexRef.current = pressIndex
      }
    }

    handleUpdateSelectedList(newList)
  }

  const handlePress = (item: LX.Music.MusicInfo, index: number) => {
    // console.log(global.lx.homePagerIdle)
    requestAnimationFrame(() => {
      // console.log(global.lx.homePagerIdle)
      if (!global.lx.homePagerIdle) return
      if (isMultiSelectModeRef.current) {
        handleSelect(item, index)
      } else {
        handlePlay(index)
      }
    })
  }

  const handleLongPress = (item: LX.Music.MusicInfo, index: number) => {
    if (isMultiSelectModeRef.current) return
    prevSelectIndexRef.current = index
    handleUpdateSelectedList([item])
    onMuiltSelectMode()
  }

  const scrollBar = useGlassScrollBar()

  const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    reportScroll(nativeEvent.contentOffset.y)
    if (listFirstScrollRef.current) {
      listFirstScrollRef.current = false
      return
    }
    void saveListPosition(listState.activeListId, nativeEvent.contentOffset.y)
  }


  const renderItem: FlatListType['renderItem'] = ({ item, index }) => {
    // 横屏双列：同一行共享 baseOffset，否则左右两张卡片会错开折叠
    const row = Math.floor(index / (rowInfo.current.rowNum ?? 1))
    const cardColor = solidCardColor(accentForIndex(row), isDark)
    return (
      // 参考视频式真实堆叠：卡片本身被钉在顶部、上层盖住下层；
      // 被压到后面的卡片由 ScrollFold 用 opacity 淡出（原生驱动）。
      <ScrollFold
        scrollY={scrollY}
        baseOffset={row * ITEM_HEIGHT}
        itemHeight={ITEM_HEIGHT}
        stackIndex={row}
        preset={FOLD}
      >
        {/* 不放入场动画：进入列表时所有卡片静止呈现，点击才由 ListItem 内的
            BounceTouchable 提供「点哪个弹哪个」的轻弹反馈 */}
        <ListItem
          item={item}
          index={index}
          activeIndex={activeIndex}
          onPress={handlePress}
          onLongPress={handleLongPress}
          onShowMenu={onShowMenu}
          selectedList={selectedList}
          rowInfo={rowInfo.current}
          isShowAlbumName={isShowAlbumName}
          isShowInterval={isShowInterval}
          cardGlass={cardGlass}
          cardColor={cardColor}
        />
      </ScrollFold>
    )
  }
  const getkey: FlatListType['keyExtractor'] = item => item.id
  const getItemLayout: FlatListType['getItemLayout'] = (data, index) => {
    // 横屏双列时同一行的两个 item 共享行偏移，否则 scrollToIndex 会定位错行
    const row = Math.floor(index / (rowInfo.current.rowNum ?? 1))
    return { length: ITEM_HEIGHT, offset: ITEM_HEIGHT * row, index }
  }

  return (
    <View style={styles.scrollWrap}>
      <AnimatedFlatList
        ref={flatListRef}
        // 原生驱动：scrollY 由原生事件直接更新，堆叠插值自动
        // 原生化，整条动画链路每帧都在 UI 线程算完，不再逐帧过 JS 桥。
        // RN 的 Animated.event 在 useNativeDriver 下仍会调用 listener，
        // 滚动条、方向上报、位置保存都不受影响。
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          {
            useNativeDriver: true,
            listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
              scrollBar.handlers.onScroll(e)
              handleScroll(e)
            },
          },
        )}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        scrollEventThrottle={16}
        onLayout={scrollBar.handlers.onLayout}
        onContentSizeChange={scrollBar.handlers.onContentSizeChange}
        showsVerticalScrollIndicator={false}
        style={[styles.list, { transform: [{ translateY: bounceY }] }]}
        contentContainerStyle={{ paddingBottom: bottomScrollPadding }}
        data={currentList}
        // 钉在顶部的卡片 layout 已滚出视口，必须关掉原生裁剪；
        // 每 cell 只有 1 个插值节点，窗口不必放大，保持常规值最省
        removeClippedSubviews={false}
        windowSize={6}
        maxToRenderPerBatch={6}
        initialNumToRender={12}
        numColumns={rowInfo.current.rowNum}
        horizontal={false}
        renderItem={renderItem}
        keyExtractor={getkey}
        extraData={activeIndex}
        getItemLayout={getItemLayout}
      />
      {scrollBar.scrollBar}
    </View>
  )
})

const styles = createStyle({
  container: {
    flex: 1,
  },
  scrollWrap: {
    flex: 1,
  },
  list: {
    flexGrow: 1,
    flexShrink: 1,
  },
})

export default List

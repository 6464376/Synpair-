import { playList } from '@/core/player/player'
import { useMemo, useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react'
import { Animated, type FlatList, View, type NativeScrollEvent, type NativeSyntheticEvent, type FlatListProps } from 'react-native'

import listState from '@/store/list/state'
import { allMusicList } from '@/utils/listManage'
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


/**
 * 各歌单上次的滚动位置（内存缓存）。
 * 从存储读位置是异步的，等读完再 scrollToOffset 会有一次明显的位移跳动（看起来像闪一下）；
 * 有了内存缓存就能在列表首帧直接定位。
 */
const lastOffsetCache = new Map<string, number>()

/** 读取内存里缓存的滚动位置（没有则 undefined） */
export const getCachedListOffset = (id: string) => lastOffsetCache.get(id)

/**
 * 在打开歌单详情页之前先把上次的滚动位置放进内存缓存。
 * 这样详情页首帧就能用 initialScrollIndex 直接渲染在目标行，
 * 不用「先渲染顶部 → 异步读到位置 → 跳过去」，跳的过程中那一段没有渲染，就是闪。
 */
export const primeListOffset = (id: string, offset: number) => {
  lastOffsetCache.set(id, offset)
}

const List = forwardRef<ListType, ListProps>(({ onShowMenu, onMuiltSelectMode, onSelectAll }, ref) => {
  // const t = useI18n()
  const flatListRef = useRef<FlatList>(null)
  // 首帧就用内存里已加载的当前歌单歌曲，避免「点进歌单先白一下再出列表」。
  // 注意必须用 listManage 里的 allMusicList —— 那才是 getListMusics 真正写入的缓存，
  // listState 里那个同名字段从来没有写入过（一直为空），这也是之前「首帧直出」没生效的原因。
  const [currentList, setList] = useState<LX.List.ListMusics>(() => {
    const id = listState.activeListId
    if (!id) return []
    const cached = allMusicList.get(id)
    return cached ? [...cached] : []
  })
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
  // 进入歌单时要恢复到的滚动位置（内存缓存，没有就是 0）
  const initialOffsetRef = useRef(lastOffsetCache.get(listState.activeListId) ?? 0)
  const initialOffset = initialOffsetRef.current
  /**
   * 让 FlatList 直接从上次浏览的位置开始渲染。
   *
   * 只给 contentOffset 是不够的：FlatList 初始永远从第 0 条开始渲染
   * （initialNumToRender 条），而视口已经被 contentOffset 挪到第 N 条 ——
   * 中间这一片既没有渲染，第 0~initialNumToRender 条又被 ScrollFold
   * 折叠成透明，于是整份列表先「消失」，再等分批渲染追上视口才「出现」。
   * initialScrollIndex 把初始渲染窗口直接挪到视口所在行，一次到位。
   */
  const initialScrollIndex = useMemo(() => {
    if (!initialOffset || !currentList.length) return undefined
    const index = Math.floor(initialOffset / ITEM_HEIGHT) * (rowInfo.current.rowNum ?? 1)
    return Math.max(0, Math.min(index, currentList.length - 1))
  }, [])
  // 滚动位置：由 Animated.event(useNativeDriver: true) 驱动，折叠插值全部跑在
  // 原生 UI 线程，滚动帧不再逐帧过 JS 桥。
  // 初值必须等于恢复后的位置，否则首帧的折叠插值（translateY/opacity）全按 0 算，
  // 视口里的卡片会被算成「已经被压进顶部」，看起来就是闪一下。
  const scrollY = useRef(new Animated.Value(initialOffset)).current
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
      // 命中内存缓存时直接渲染；没命中时先保留当前列表，等异步读完再替换。
      // 以前这里会先 setList([]) 清空，表现出来就是整个列表「消失一下再出现」。
      const cached = allMusicList.get(id)
      if (cached) setList([...cached])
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
    // 首帧优先：进入歌单前已经预取过歌曲（在内存缓存里）时，直接用它渲染，
    // 不再等 getListPrevSelectId / getListMusics / getListPosition 这几个异步读取，
    // 否则点进歌单会先空一下、再整表重建一次，看起来就是卡顿。
    const cachedId = listState.activeListId
    if (!global.lx.jumpMyListPosition && cachedId && allMusicList.has(cachedId)) {
      currentListIdRef.current = cachedId
      isUpdateingList = false
      listFirstScrollRef.current = true
      // 滚动位置属于锦上添花，异步补上即可，不阻塞首帧；
      // 如果内存里已有上次的位置，列表首帧就用 contentOffset 定位好了，这里不必再动
      if (!lastOffsetCache.has(cachedId)) {
        void getListPosition(cachedId).then((position) => {
          if (currentListIdRef.current != cachedId) return
          try {
            flatListRef.current?.scrollToOffset({ offset: position, animated: false })
          } catch {}
        })
      }
    } else if (global.lx.jumpMyListPosition) {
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
  const restoredOffsetRef = useRef(false)
  const handleContentSizeChange = (w: number, h: number) => {
    scrollBar.handlers.onContentSizeChange(w, h)
    // contentOffset 只在「布局完成那一刻」应用一次，如果那时内容高度还没算全，
    // 位置会被夹小。这里拿到真实内容高度后再校一次，保证恢复落点准确且只做一次。
    if (restoredOffsetRef.current) return
    restoredOffsetRef.current = true
    if (initialOffset > 0) flatListRef.current?.scrollToOffset({ offset: initialOffset, animated: false })
  }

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
              // 记住该歌单的滚动位置，下次进来列表首帧就能直接定位
              if (currentListIdRef.current) lastOffsetCache.set(currentListIdRef.current, e.nativeEvent.contentOffset.y)
            },
          },
        )}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        scrollEventThrottle={16}
        onLayout={scrollBar.handlers.onLayout}
        onContentSizeChange={handleContentSizeChange}
        showsVerticalScrollIndicator={false}
        style={[styles.list, { transform: [{ translateY: bounceY }] }]}
        contentContainerStyle={{ paddingBottom: bottomScrollPadding }}
        // 首帧直接落在上次浏览的位置，避免先渲染在顶部再跳到目标位置
        contentOffset={{ x: 0, y: initialOffset }}
        // 初始渲染窗口也放在同一行，视口里不会出现「没渲染的空洞」
        initialScrollIndex={initialScrollIndex}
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

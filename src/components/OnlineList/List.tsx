import {
  useMemo, useRef, useState, forwardRef, useImperativeHandle,
  createElement, isValidElement, type ComponentType,
} from 'react'
import {
  Animated, type FlatList, type FlatListProps, RefreshControl, View,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native'

// import { useMusicList } from '@/store/list/hook'
import ListItem, { ITEM_HEIGHT } from './ListItem'
import { createStyle, getRowInfo, type RowInfoType } from '@/utils/tools'
import type { Position } from './ListMenu'
import type { SelectMode } from './MultipleModeBar'
import { useTheme } from '@/store/theme/hook'
import settingState from '@/store/setting/state'
import { MULTI_SELECT_BAR_HEIGHT } from './MultipleModeBar'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { handlePlay } from './listAction'
import { useSettingValue } from '@/store/setting/hook'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'
import { useGlassScrollBar } from '@/components/common/GlassScrollBar'
import { useCardGlass } from '@/components/common/ListGlassCard'
import ScrollFold, { FOLD_PRESET } from '@/components/common/ScrollFold'
import { accentForIndex, solidCardColor } from '@/theme/cardColors'
import { useScrollBoundaryBounce } from '@/utils/scrollBounce'

type FlatListType = FlatListProps<LX.Music.MusicInfoOnline>

const FOLD = FOLD_PRESET.list
// header 高度不固定，用 onLayout 实测后补进折叠内容坐标，折叠线才不会偏移
const AnimatedFlatList = Animated.FlatList

export type {
  RowInfoType,
}

export interface ListProps {
  onShowMenu: (musicInfo: LX.Music.MusicInfoOnline, index: number, position: Position) => void
  onMuiltSelectMode: () => void
  onSelectAll: (isAll: boolean) => void
  onRefresh: () => void
  onLoadMore: () => void
  onPlayList?: (index: number) => void
  progressViewOffset?: number
  ListHeaderComponent?: FlatListType['ListEmptyComponent']
  checkHomePagerIdle: boolean
  rowType?: RowInfoType
  initList?: LX.Music.MusicInfoOnline[]
}
export interface ListType {
  setList: (list: LX.Music.MusicInfoOnline[], isAppend: boolean, showSource: boolean) => void
  setIsMultiSelectMode: (isMultiSelectMode: boolean) => void
  setSelectMode: (mode: SelectMode) => void
  selectAll: (isAll: boolean) => void
  getSelectedList: () => LX.Music.MusicInfoOnline[]
  getList: () => LX.Music.MusicInfoOnline[]
  setStatus: (val: Status) => void
}
export type Status = 'loading' | 'refreshing' | 'end' | 'error' | 'idle'


const List = forwardRef<ListType, ListProps>(({
  onShowMenu,
  onMuiltSelectMode,
  onSelectAll,
  onRefresh,
  onLoadMore,
  onPlayList,
  progressViewOffset,
  ListHeaderComponent,
  checkHomePagerIdle,
  rowType,
  initList,
}, ref) => {
  // const t = useI18n()
  const theme = useTheme()
  const flatListRef = useRef<FlatList>(null)
  // 用传入的首屏列表作为初始状态，避免歌单详情页第一帧空列表闪屏
  const [currentList, setList] = useState<LX.Music.MusicInfoOnline[]>(initList ?? [])
  const [showSource, setShowSource] = useState(false)
  const isMultiSelectModeRef = useRef(false)
  const selectModeRef = useRef<SelectMode>('single')
  const prevSelectIndexRef = useRef(-1)
  const [selectedList, setSelectedList] = useState<LX.Music.MusicInfoOnline[]>([])
  const selectedListRef = useRef<LX.Music.MusicInfoOnline[]>([])
  const [visibleMultiSelect, setVisibleMultiSelect] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const rowInfo = useRef(getRowInfo(rowType))
  const isShowAlbumName = useSettingValue('list.isShowAlbumName')
  const isShowInterval = useSettingValue('list.isShowInterval')
  // 整份列表只订阅一次玻璃配色，传给每一行，避免几十行各挂主题/设置订阅
  const cardGlass = useCardGlass()
  // 滚动位置：Animated.event(useNativeDriver: true) 驱动，折叠插值全在原生 UI 线程
  const scrollY = useRef(new Animated.Value(0)).current
  // 歌单详情页等会传一个高度不固定的 header；实测后补进折叠内容坐标
  const [headerHeight, setHeaderHeight] = useState(0)
  // 底部半屏留白：悬浮播放条 / Dock 会盖住列表末尾，留出空白后最后一项能滑到屏幕中部，
  // 也让「划到底还能继续划」的手感在所有在线列表里一致
  const bottomScrollPadding = useBottomScrollPadding()
  // 划到顶 / 到底轻轻弹一下（边界回弹）
  const { bounceY, onScrollEndDrag, onMomentumScrollEnd } = useScrollBoundaryBounce()
  // const currentListIdRef = useRef('')
  // console.log('render music list')

  useImperativeHandle(ref, () => ({
    setList(list, isAppend, showSource) {
      setList(list)
      setShowSource(showSource)
      if (!isAppend && selectedListRef.current.length) setSelectedList(selectedListRef.current = [])
    },
    setIsMultiSelectMode(isMultiSelectMode) {
      isMultiSelectModeRef.current = isMultiSelectMode
      if (!isMultiSelectMode) {
        prevSelectIndexRef.current = -1
        handleUpdateSelectedList([])
      }
      setVisibleMultiSelect(isMultiSelectMode)
    },
    setSelectMode(mode) {
      selectModeRef.current = mode
    },
    selectAll(isAll) {
      let list: LX.Music.MusicInfoOnline[]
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
    getList() {
      return currentList
    },
    setStatus(val) {
      setStatus(val)
    },
  }))


  const handleUpdateSelectedList = (newList: LX.Music.MusicInfoOnline[]) => {
    if (selectedListRef.current.length && newList.length == currentList.length) onSelectAll(true)
    else if (selectedListRef.current.length == currentList.length) onSelectAll(false)
    selectedListRef.current = newList
    setSelectedList(newList)
  }
  const handleSelect = (item: LX.Music.MusicInfoOnline, pressIndex: number) => {
    let newList: LX.Music.MusicInfoOnline[]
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

  const handlePress = (item: LX.Music.MusicInfoOnline, index: number) => {
    requestAnimationFrame(() => {
      if (checkHomePagerIdle && !global.lx.homePagerIdle) return
      if (isMultiSelectModeRef.current) {
        handleSelect(item, index)
      } else {
        if (settingState.setting['list.isClickPlayList'] && onPlayList != null) {
          onPlayList(index)
        } else {
          // console.log(currentList[index])
          handlePlay(currentList[index])
        }
      }
    })
  }

  const handleLongPress = (item: LX.Music.MusicInfoOnline, index: number) => {
    if (isMultiSelectModeRef.current) return
    prevSelectIndexRef.current = index
    handleUpdateSelectedList([item])
    onMuiltSelectMode()
  }

  const handleLoadMore = () => {
    if (status != 'idle') return
    onLoadMore()
  }


  // header 外层包一层测量 View：拿到真实高度后再算折叠坐标，避免歌单详情页
  // 这类带大 header 的列表出现「折叠线偏移 / 顶部卡片提前被钉住」。
  const measuredHeader = useMemo(() => {
    if (!ListHeaderComponent) return null
    const inner = isValidElement(ListHeaderComponent)
      ? ListHeaderComponent
      : createElement(ListHeaderComponent as ComponentType<unknown>)
    return (
      <View onLayout={e => {
        const h = e.nativeEvent.layout.height
        setHeaderHeight(prev => Math.abs(prev - h) < 1 ? prev : h)
      }}>
        {inner}
      </View>
    )
  }, [ListHeaderComponent])

  const renderItem: FlatListType['renderItem'] = ({ item, index }) => {
    // 横屏双列：同一行共享 baseOffset，左右卡片才不会错开
    const row = Math.floor(index / (rowInfo.current.rowNum ?? 1))
    const cardColor = solidCardColor(accentForIndex(row), theme.isDark)
    return (
      // 参考视频式真实堆叠：卡片本身被钉在顶部、上层盖住下层；
      // 被压到后面的卡片由 ScrollFold 用 opacity 淡出（原生驱动）。
      <ScrollFold
        scrollY={scrollY}
        baseOffset={headerHeight + row * ITEM_HEIGHT}
        itemHeight={ITEM_HEIGHT}
        stackIndex={row}
        preset={FOLD}
      >
        {/* 不放入场动画：进入列表时所有卡片静止呈现，点击才由 ListItem 内的
            BounceTouchable 提供「点哪个弹哪个」的轻弹反馈 */}
        <ListItem
          item={item}
          index={index}
          showSource={showSource}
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
    // 横屏双列：同一行共享行偏移，否则 scrollToIndex 会定位错行
    const row = Math.floor(index / (rowInfo.current.rowNum ?? 1))
    return { length: ITEM_HEIGHT, offset: ITEM_HEIGHT * row, index }
  }
  const refreshControl = useMemo(() => (
    <RefreshControl
      colors={[theme['c-primary']]}
      // progressBackgroundColor={theme.primary}
      refreshing={status == 'refreshing'}
      onRefresh={onRefresh} />
  ), [status, onRefresh, theme])
  const footerComponent = useMemo(() => {
    let label: FooterLabel
    switch (status) {
      case 'refreshing': return null
      case 'loading':
        label = 'list_loading'
        break
      case 'end':
        label = 'list_end'
        break
      case 'error':
        label = 'list_error'
        break
      case 'idle':
        label = null
        break
    }
    return (
      <View style={{ width: '100%', paddingBottom: visibleMultiSelect ? MULTI_SELECT_BAR_HEIGHT : 0 }} >
        <Footer label={label} onLoadMore={onLoadMore} />
      </View>
    )
  }, [onLoadMore, status, visibleMultiSelect])

  const scrollBar = useGlassScrollBar()

  return (
    <View style={styles.scrollWrap}>
      <AnimatedFlatList
        ref={flatListRef}
        style={[styles.list, { transform: [{ translateY: bounceY }] }]}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        contentContainerStyle={{ paddingBottom: bottomScrollPadding }}
        showsVerticalScrollIndicator={false}
        // 原生驱动：折叠插值全部跑在原生 UI 线程，滚动帧不再逐帧过 JS 桥。
        // Animated.event 在 useNativeDriver 下仍会调用 listener，滚动条 / 方向上报照常。
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          {
            useNativeDriver: true,
            listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
              scrollBar.handlers.onScroll(e)
              reportScroll(e.nativeEvent.contentOffset.y)
            },
          },
        )}
        scrollEventThrottle={16}
        onLayout={scrollBar.handlers.onLayout}
        onContentSizeChange={scrollBar.handlers.onContentSizeChange}
        data={currentList}
        numColumns={rowInfo.current.rowNum}
        horizontal={false}
        // 钉在顶部的卡片 layout 已滚出视口，必须关掉原生裁剪；
        // 每 cell 只有 1 个插值节点，窗口不必放大，保持常规值最省
        removeClippedSubviews={false}
        windowSize={6}
        maxToRenderPerBatch={6}
        initialNumToRender={12}
        renderItem={renderItem}
        keyExtractor={getkey}
        getItemLayout={getItemLayout}
        onEndReachedThreshold={0.5}
        onEndReached={handleLoadMore}
        progressViewOffset={progressViewOffset}
        ListHeaderComponent={measuredHeader}
        refreshControl={refreshControl}
        ListFooterComponent={footerComponent}
      />
      {scrollBar.scrollBar}
    </View>
  )
})

type FooterLabel = 'list_loading' | 'list_end' | 'list_error' | null
const Footer = ({ label, onLoadMore }: {
  label: FooterLabel
  onLoadMore: () => void
}) => {
  const theme = useTheme()
  const t = useI18n()
  const handlePress = () => {
    if (label != 'list_error') return
    onLoadMore()
  }
  return (
    label
      ? (
          <View>
            <Text onPress={handlePress} style={styles.footer} color={theme['c-font-label']}>{t(label)}</Text>
          </View>
        )
      : null
  )
}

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
  footer: {
    textAlign: 'center',
    padding: 10,
  },
})

export default List

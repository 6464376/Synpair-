import { useRef, useEffect } from 'react'
import { View } from 'react-native'

import HeaderBar, { type HeaderBarProps, type HeaderBarType } from './HeaderBar'
import searchState, { type SearchType } from '@/store/search/state'
import searchMusicState from '@/store/search/music/state'
import searchSonglistState from '@/store/search/songlist/state'
import { getSearchSetting, saveSearchSetting } from '@/utils/data'
import { createStyle } from '@/utils/tools'
import List, { type ListType } from './List'
import { addHistoryWord, setSearchText } from '@/core/search/search'
import { useHorizontalMode } from '@/utils/hooks'

/**
 * 搜索
 *
 * 之前是三层叠起来的：顶部标题行放类型分段、下面一行搜索框 + 音源，再往下还有
 * 一个联想浮层（TipList），信息密度过高。现在收敛为：
 *   一行大搜索框 → 一行「单曲/歌单 + 音源」→ 结果或热搜/历史
 * 联想浮层已去掉，输入后直接回车搜索。
 */

interface SearchInfo {
  temp_source: LX.OnlineSource
  source: LX.OnlineSource | 'all'
  searchType: 'music' | 'songlist'
}

export default () => {
  const headerBarRef = useRef<HeaderBarType>(null)
  const listRef = useRef<ListType>(null)
  const searchInfo = useRef<SearchInfo>({ temp_source: 'kw', source: 'kw', searchType: 'music' })
  const isHorizontalMode = useHorizontalMode()

  useEffect(() => {
    void getSearchSetting().then(info => {
      searchInfo.current.temp_source = info.temp_source
      searchInfo.current.source = info.source
      searchInfo.current.searchType = info.type
      switch (info.type) {
        case 'music':
          headerBarRef.current?.setSourceList(searchMusicState.sources, info.source)
          break
        case 'songlist':
          headerBarRef.current?.setSourceList(searchSonglistState.sources, info.source)
          break
      }
      headerBarRef.current?.setText(searchState.searchText)
      listRef.current?.loadList(searchState.searchText, searchInfo.current.source, searchInfo.current.searchType)
    })

    const handleTypeChange = (type: SearchType) => {
      searchInfo.current.searchType = type
      void saveSearchSetting({ type })
      const sources = type === 'songlist' ? searchSonglistState.sources : searchMusicState.sources
      const source = sources.includes(searchInfo.current.source as never)
        ? searchInfo.current.source
        : (sources[0] ?? searchInfo.current.source)
      searchInfo.current.source = source
      headerBarRef.current?.setSourceList(sources, source)
      listRef.current?.loadList(searchState.searchText, source, type)
    }
    global.app_event.on('searchTypeChanged', handleTypeChange)

    return () => {
      global.app_event.off('searchTypeChanged', handleTypeChange)
    }
  }, [])


  const handleSourceChange: HeaderBarProps['onSourceChange'] = (source) => {
    searchInfo.current.source = source
    void saveSearchSetting({ source })
    listRef.current?.loadList(searchState.searchText, source, searchInfo.current.searchType)
  }

  const handleSearch = (text: string) => {
    const keyword = text.trim()
    // 记到全局搜索状态里：切「歌单 / 单曲」或换音源时就能直接用这句重新搜，
    // 不会再把输入框清空、要用户重新打一遍。
    setSearchText(keyword)
    headerBarRef.current?.setText(keyword)
    headerBarRef.current?.blur()
    if (keyword) void addHistoryWord(keyword)
    listRef.current?.loadList(keyword, searchInfo.current.source, searchInfo.current.searchType)
  }

  return (
    <View style={styles.container}>
      <View style={[styles.inner, isHorizontalMode ? styles.innerHorizontal : null]}>
        <HeaderBar
          ref={headerBarRef}
          onSourceChange={handleSourceChange}
          onSearch={handleSearch}
        />
        <View style={styles.content}>
          <List ref={listRef} onSearch={handleSearch} />
        </View>
      </View>
    </View>
  )
}

const styles = createStyle({
  container: {
    width: '100%',
    flex: 1,
  },
  inner: {
    width: '100%',
    flex: 1,
  },
  innerHorizontal: {
    // 横屏：搜索框、来源标签、热搜列表统一限宽居中，不再横向拉满整块面板
    maxWidth: 720,
    alignSelf: 'center',
  },
  content: {
    flex: 1,
  },
})

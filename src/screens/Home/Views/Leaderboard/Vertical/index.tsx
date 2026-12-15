import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import MusicList, { type MusicListType } from '../MusicList'
import { getLeaderboardSetting, saveLeaderboardSetting } from '@/utils/data'
import HeaderBar, { type HeaderBarType } from './HeaderBar'
import BoardsList, { type BoardsListType } from '../BoardsList'
import { getBoardsList } from '@/core/leaderboard'
import { handleCollect, handlePlay } from '../listAction'
import boardState, { type BoardItem } from '@/store/leaderboard/state'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle, toast } from '@/utils/tools'
import { setHomePagerLock } from '@/core/homePager'

/**
 * 排行榜（Synpair）
 *
 * 参考图里排行榜就是一面「榜单墙」：上面是音源胶囊，下面是双列彩色榜单卡。
 * 原来的抽屉（榜单列表 + 底部歌曲列表）跟洛雪原生一样，这里改成两层：
 *  - 第一层：榜单墙
 *  - 第二层：进入某个榜单后的歌曲列表，左上角圆形返回
 */
/** 榜单详情：进入后才挂载，挂载时加载第一页 */
const BoardDetail = ({ id, name, source, onBack, onPlay }: {
  id: string
  name: string
  source: LX.OnlineSource
  onBack: () => void
  onPlay: () => void
}) => {
  const c = useParallaxColors()
  const musicListRef = useRef<MusicListType>(null)

  useEffect(() => {
    musicListRef.current?.loadList(source, id)
  }, [id, source])

  return (
    <View style={styles.container}>
      <View style={styles.detailHead}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.6}
          onPress={onBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="返回榜单"
        >
          <Icon name="chevron-left-2" size={15} color={c.accentText} />
        </TouchableOpacity>
        <Text size={17} color={c.label} style={styles.detailTitle} numberOfLines={1}>{name}</Text>
        <TouchableOpacity
          style={[styles.playBtn, { backgroundColor: c.accent }]}
          activeOpacity={0.82}
          onPress={onPlay}
        >
          <Icon name="play-outline" size={12} color="#fff" />
          <Text size={12} color="#fff" style={styles.playText}>播放</Text>
        </TouchableOpacity>
      </View>
      <MusicList ref={musicListRef} />
    </View>
  )
}

export default () => {
  const boardsListRef = useRef<BoardsListType>(null)
  const headerBarRef = useRef<HeaderBarType>(null)
  const boundInfo = useRef<{ source: LX.OnlineSource, id: string | null }>({ source: 'kw', id: null })
  const [openedBoard, setOpenedBoard] = useState<{ id: string, name: string } | null>(null)

  useEffect(() => {
    setHomePagerLock(!!openedBoard)
    return () => { setHomePagerLock(false) }
  }, [openedBoard])

  const loadBoards = useCallback((source: LX.OnlineSource, boardId?: string) => {
    void getBoardsList(source).then(list => {
      const bound = list.find(l => l.id === boardId) ?? list[0]
      if (!bound) {
        toast('这个音源暂时没有榜单数据')
        return
      }
      boardsListRef.current?.setList(list, bound.id)
      headerBarRef.current?.setBound(source, bound.id, bound.name)
      boundInfo.current.id = bound.id
    }).catch(() => {
      // 换源失败时必须有反馈，否则用户只会觉得“点了没反应”
      toast('榜单加载失败，请检查网络或换个音源')
    })
  }, [])

  const handleOpenBoard = useCallback((item: BoardItem) => {
    boundInfo.current.id = item.id
    setOpenedBoard({ id: item.id, name: item.name })
    void saveLeaderboardSetting({ source: boundInfo.current.source, boardId: item.id })
  }, [])

  const handleSourceChange = useCallback((source: LX.OnlineSource) => {
    boundInfo.current.source = source
    boundInfo.current.id = null
    headerBarRef.current?.setBound(source, '', '')
    loadBoards(source)
  }, [loadBoards])

  const handlePlayBoard = useCallback((id: string) => {
    void handlePlay(id, boardState.listDetailInfo.list)
  }, [])
  const handleCollectBoard = useCallback((id: string, name: string) => {
    void handleCollect(id, name, boundInfo.current.source)
  }, [])

  useEffect(() => {
    void getLeaderboardSetting().then(({ source, boardId }) => {
      boundInfo.current.source = source
      boundInfo.current.id = boardId
      loadBoards(source, boardId)
    })
  }, [loadBoards])

  // 榜单墙与榜单详情始终同时挂载：进入详情时只把榜单墙 display:none 隐藏，
  // 不卸载，这样返回时音源 / 榜单列表状态原样保留，不会出现「先跳回酷我、再闪回」的慢恢复。
  return (
    <View style={styles.container}>
      <View style={[styles.boardWall, openedBoard ? styles.boardWallHidden : null]}>
        <HeaderBar ref={headerBarRef} onShowBound={() => {}} onSourceChange={handleSourceChange} />
        <BoardsList
          ref={boardsListRef}
          onBoundChange={(id) => {
            const boards = boardState.boards[boundInfo.current.source]?.list ?? []
            const board = boards.find(b => b.id === id)
            if (board) handleOpenBoard(board)
          }}
          onCollect={handleCollectBoard}
          onPlay={handlePlayBoard}
        />
      </View>
      {openedBoard
        ? (
            <BoardDetail
              id={openedBoard.id}
              name={openedBoard.name}
              source={boundInfo.current.source}
              onBack={() => { setOpenedBoard(null) }}
              onPlay={() => { handlePlayBoard(openedBoard.id) }}
            />
          )
        : null}
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
  },
  boardWall: {
    flex: 1,
  },
  boardWallHidden: {
    display: 'none',
  },
  detailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 15,
    paddingTop: 2,
    paddingBottom: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTitle: {
    flex: 1,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 12,
  },
  playText: {
    fontWeight: '700',
  },
})

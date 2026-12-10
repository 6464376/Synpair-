import { memo, useMemo, useEffect, useRef, useState, useCallback } from 'react'
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native'
import PagerView, { type PagerViewOnPageSelectedEvent } from 'react-native-pager-view'

import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import CommentHot from '@/screens/Comment/CommentHot'
import CommentNew from '@/screens/Comment/CommentNew'
import { toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import { COMPONENT_IDS } from '@/config/constant'
import { setComponentId } from '@/core/common'
import playerState from '@/store/player/state'
import { pop } from '@/navigation'
import commonState from '@/store/common/state'
import { useStatusbarHeight } from '@/store/common/hook'
import { useAppleColors, AM_FONT } from '../tokens'

type ActiveId = 'hot' | 'new'

const HotCommentPage = memo(({ activeId, musicInfo, onUpdateTotal }: {
  activeId: ActiveId
  musicInfo: LX.Music.MusicInfoOnline
  onUpdateTotal: (total: number) => void
}) => {
  const initedRef = useRef(false)
  const comment = useMemo(() => <CommentHot musicInfo={musicInfo} onUpdateTotal={onUpdateTotal} />, [musicInfo, onUpdateTotal])
  switch (activeId) {
    case 'hot':
      if (!initedRef.current) initedRef.current = true
      return comment
    default:
      return initedRef.current ? comment : null
  }
})

const NewCommentPage = memo(({ activeId, musicInfo, onUpdateTotal }: {
  activeId: ActiveId
  musicInfo: LX.Music.MusicInfoOnline
  onUpdateTotal: (total: number) => void
}) => {
  const initedRef = useRef(false)
  const comment = useMemo(() => <CommentNew musicInfo={musicInfo} onUpdateTotal={onUpdateTotal} />, [musicInfo, onUpdateTotal])
  switch (activeId) {
    case 'new':
      if (!initedRef.current) initedRef.current = true
      return comment
    default:
      return initedRef.current ? comment : null
  }
})

const TABS = ['hot', 'new'] as const

const getMusicInfo = (musicInfo: LX.Player.PlayMusic | null) => {
  if (!musicInfo) return null
  return 'progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo
}

/**
 * 界面二（Apple Music）评论页：顶部 sheet + 分段标签（精彩/最新）+ 列表 + 底部输入条。
 * 复用界面一的 CommentHot / CommentNew 列表组件，仅重写外壳语义色为 Apple 色板。
 */
export default memo(({ componentId }: { componentId: string }) => {
  const pagerViewRef = useRef<PagerView>(null)
  const [activeId, setActiveId] = useState<ActiveId>('hot')
  const [musicInfo, setMusicInfo] = useState<LX.Music.MusicInfo | null>(getMusicInfo(playerState.playMusicInfo.musicInfo))
  const t = useI18n()
  const c = useAppleColors()
  const statusBarHeight = useStatusbarHeight()
  const [total, setTotal] = useState({ hot: 0, new: 0 })
  const [draft, setDraft] = useState('')

  useEffect(() => {
    setComponentId(COMPONENT_IDS.comment, componentId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tabs = useMemo(() => {
    return [
      { id: TABS[0], label: t('comment_tab_hot', { total: total.hot ? String(total.hot) : '' }) },
      { id: TABS[1], label: t('comment_tab_new', { total: total.new ? String(total.new) : '' }) },
    ] as const
  }, [total, t])

  const toggleTab = useCallback((id: ActiveId) => {
    setActiveId(id)
    pagerViewRef.current?.setPage(TABS.findIndex(tab => tab == id))
  }, [])

  const onPageSelected = useCallback(({ nativeEvent }: PagerViewOnPageSelectedEvent) => {
    setActiveId(TABS[nativeEvent.position])
  }, [])

  const refreshComment = useCallback(() => {
    if (!playerState.playMusicInfo.musicInfo) return
    let playerMusicInfo = playerState.playMusicInfo.musicInfo
    if ('progress' in playerMusicInfo) playerMusicInfo = playerMusicInfo.metadata.musicInfo

    if (musicInfo && musicInfo.id == playerMusicInfo.id) {
      toast(t('comment_refresh', { name: musicInfo.name }))
      return
    }
    setMusicInfo(playerMusicInfo)
  }, [musicInfo, t])

  const setHotTotal = useCallback((total: number) => {
    setTotal(totalInfo => ({ ...totalInfo, hot: total }))
  }, [])
  const setNewTotal = useCallback((total: number) => {
    setTotal(totalInfo => ({ ...totalInfo, new: total }))
  }, [])

  const close = () => {
    void pop(commonState.componentIds.comment!)
  }

  const handleSend = () => {
    toast('评论发表功能暂未开放，可到对应音源 App 里评论')
  }

  return (
    <View style={[styles.root, { backgroundColor: c.groupedBackground }]}>
      {musicInfo == null
        ? null
        : (
          <View style={{ flex: 1 }}>
            <View style={{ height: statusBarHeight }} />
            <View style={[styles.sheet, { backgroundColor: c.card }]}>
              <View style={styles.grabberWrap} pointerEvents="none">
                <View style={[styles.grabber, { backgroundColor: c.fill2 }]} />
              </View>
              <View style={styles.header}>
                <View style={styles.headerText}>
                  <Text size={AM_FONT.footnote} color={c.secondary} style={styles.headerLabel}>评论</Text>
                  <Text size={AM_FONT.body} color={c.label} style={styles.headerTitle} numberOfLines={1}>{musicInfo.name}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.closeBtn, { backgroundColor: c.fill }]}
                  activeOpacity={0.7}
                  onPress={close}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="关闭评论"
                >
                  <Icon name="close" size={12} color={c.secondary} />
                </TouchableOpacity>
              </View>

              {musicInfo.source == 'local'
                ? (
                  <View style={styles.unsupported}>
                    <Text size={AM_FONT.caption} color={c.secondary}>{t('comment_not support')}</Text>
                  </View>
                  )
                : (
                  <>
                    <View style={styles.tabRow}>
                      <View style={[styles.tabs, { backgroundColor: c.fill }]}>
                        {tabs.map(({ id, label }) => {
                          const isActive = activeId == id
                          return (
                            <TouchableOpacity
                              key={id}
                              style={[styles.tab, isActive ? { backgroundColor: c.card } : null]}
                              activeOpacity={0.7}
                              onPress={() => { toggleTab(id) }}
                            >
                              <Text size={AM_FONT.caption} color={isActive ? c.accent : c.secondary} style={isActive ? styles.tabActiveText : undefined}>{label}</Text>
                            </TouchableOpacity>
                          )
                        })}
                      </View>
                      <TouchableOpacity
                        style={styles.refreshBtn}
                        activeOpacity={0.6}
                        onPress={refreshComment}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityRole="button"
                        accessibilityLabel="刷新评论"
                      >
                        <Icon name="available_updates" size={17} color={c.secondary} />
                      </TouchableOpacity>
                    </View>
                    <PagerView
                      ref={pagerViewRef}
                      onPageSelected={onPageSelected}
                      style={styles.pagerView}
                    >
                      <View collapsable={false} style={styles.pageStyle}>
                        <HotCommentPage activeId={activeId} musicInfo={musicInfo as LX.Music.MusicInfoOnline} onUpdateTotal={setHotTotal} />
                      </View>
                      <View collapsable={false} style={styles.pageStyle}>
                        <NewCommentPage activeId={activeId} musicInfo={musicInfo as LX.Music.MusicInfoOnline} onUpdateTotal={setNewTotal} />
                      </View>
                    </PagerView>
                    <View style={[styles.inputBar, { borderTopColor: c.separator }]}>
                      <View style={[styles.inputWrap, { backgroundColor: c.fill }]}>
                        <TextInput
                          value={draft}
                          onChangeText={setDraft}
                          placeholder="说点什么..."
                          placeholderTextColor={c.secondary}
                          style={[styles.input, { color: c.label }]}
                          returnKeyType="send"
                          onSubmitEditing={handleSend}
                        />
                      </View>
                      <TouchableOpacity
                        style={[styles.sendBtn, { backgroundColor: draft.trim() ? c.accent : c.fill }]}
                        activeOpacity={0.75}
                        onPress={handleSend}
                      >
                        <Text size={AM_FONT.caption} color={draft.trim() ? '#fff' : c.secondary} style={styles.sendText}>发送</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                  )}
            </View>
          </View>
          )}
    </View>
  )
})

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  sheet: {
    flex: 1,
    marginTop: 6,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: 'hidden',
    paddingTop: 4,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 5,
    paddingBottom: 2,
  },
  grabber: {
    width: 34,
    height: 4,
    borderRadius: 2,
    opacity: 0.5,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 8,
  },
  headerText: {
    flex: 1,
    alignItems: 'center',
  },
  headerLabel: {
    letterSpacing: 1,
  },
  headerTitle: {
    fontWeight: '800',
    marginTop: 2,
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    right: 16,
    bottom: 8,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    gap: 8,
    paddingBottom: 6,
  },
  tabs: {
    flex: 1,
    flexDirection: 'row',
    height: 34,
    borderRadius: 17,
    padding: 3,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  tabActiveText: {
    fontWeight: '700',
  },
  refreshBtn: {
    width: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagerView: {
    flex: 1,
  },
  pageStyle: {
    overflow: 'hidden',
  },
  unsupported: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 15,
    paddingTop: 8,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputWrap: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  input: {
    padding: 0,
    fontSize: 13,
  },
  sendBtn: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendText: {
    fontWeight: '700',
  },
})

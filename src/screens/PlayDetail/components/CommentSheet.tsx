import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native'
import PagerView, { type PagerViewOnPageSelectedEvent } from 'react-native-pager-view'

import Modal, { type ModalType } from '@/components/common/Modal'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSheetSurface } from '@/components/common/MiniSheet'
import { GlassPanel } from '@/components/common/GlassBlur'
import { useTheme } from '@/store/theme/hook'
import { useWindowSize } from '@/utils/hooks'
import { createStyle, toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import playerState from '@/store/player/state'
import CommentHot from '@/screens/Comment/CommentHot'
import CommentNew from '@/screens/Comment/CommentNew'
import { getCommentSources, type CommentSourceItem } from '@/screens/Comment/utils'
import {
  getCommentSheetState,
  hideCommentSheet,
  subscribeCommentSheet,
} from '@/core/commentSheet'

type ActiveId = 'hot' | 'new'
const TABS = ['hot', 'new'] as const

const getPlayerMusicInfo = (): LX.Music.MusicInfo | null => {
  const musicInfo = playerState.playMusicInfo.musicInfo
  if (!musicInfo) return null
  return 'progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo
}

/** 两个分页都常驻，切换时不再重新拉接口 */
const HotPage = memo(({ activeId, musicInfo, onUpdateTotal }: {
  activeId: ActiveId
  musicInfo: LX.Music.MusicInfoOnline
  onUpdateTotal: (total: number) => void
}) => {
  const initedRef = useRef(false)
  const comment = useMemo(() => <CommentHot musicInfo={musicInfo} onUpdateTotal={onUpdateTotal} />, [musicInfo, onUpdateTotal])
  if (activeId == 'hot') initedRef.current = true
  return initedRef.current ? comment : null
})

const NewPage = memo(({ activeId, musicInfo, onUpdateTotal }: {
  activeId: ActiveId
  musicInfo: LX.Music.MusicInfoOnline
  onUpdateTotal: (total: number) => void
}) => {
  const initedRef = useRef(false)
  const comment = useMemo(() => <CommentNew musicInfo={musicInfo} onUpdateTotal={onUpdateTotal} />, [musicInfo, onUpdateTotal])
  if (activeId == 'new') initedRef.current = true
  return initedRef.current ? comment : null
})

/**
 * 评论迷你窗口（小于 3/4 屏的底部悬浮卡）
 * 结构：拖动条 + 歌名 + 精彩/最新分段 + 刷新 + 评论列表 + 底部输入条
 */
const CommentSheet = ({ visible, onHide }: { visible: boolean, onHide: () => void }) => {
  const c = useParallaxColors()
  const theme = useTheme()
  const surface = useSheetSurface()
  const t = useI18n()
  const windowSize = useWindowSize()
  const modalRef = useRef<ModalType>(null)
  const pagerViewRef = useRef<PagerView>(null)
  const [activeId, setActiveId] = useState<ActiveId>('hot')
  const [musicInfo, setMusicInfo] = useState<LX.Music.MusicInfo | null>(getPlayerMusicInfo)
  const [total, setTotal] = useState({ hot: 0, new: 0 })
  const [draft, setDraft] = useState('')
  const [commentSources, setCommentSources] = useState<CommentSourceItem[]>([])
  const [activeSource, setActiveSource] = useState<string>('')

  useEffect(() => {
    modalRef.current?.setVisible(visible)
    if (!visible) return
    // 每次打开都以当前播放的歌为准
    setMusicInfo(getPlayerMusicInfo())
    setActiveId('hot')
    setDraft('')
    requestAnimationFrame(() => { pagerViewRef.current?.setPage(0) })
  }, [visible])

  // 切歌 / 换来源时，跨平台匹配可切换的评论来源
  useEffect(() => {
    let cancelled = false
    setCommentSources([])
    setActiveSource('')
    if (!musicInfo || musicInfo.source == 'local') return
    void getCommentSources(musicInfo as LX.Music.MusicInfoOnline).then(list => {
      if (cancelled) return
      setCommentSources(list)
      setActiveSource(list[0]?.source ?? '')
    })
    return () => { cancelled = true }
  }, [musicInfo?.id])

  // 切歌时窗口开着也同步换歌（和原生评论页一致）
  useEffect(() => {
    if (!visible) return
    const handleMusicChange = () => { setMusicInfo(getPlayerMusicInfo()) }
    global.state_event.on('playMusicInfoChanged', handleMusicChange)
    return () => { global.state_event.off('playMusicInfoChanged', handleMusicChange) }
  }, [visible])

  const sheetHeight = useMemo(() => {
    const height = windowSize.height || 780
    return Math.min(Math.round(height * 0.74), 660)
  }, [windowSize.height])

  const tabs = useMemo(() => ([
    { id: TABS[0], label: t('comment_tab_hot', { total: total.hot ? String(total.hot) : '' }) },
    { id: TABS[1], label: t('comment_tab_new', { total: total.new ? String(total.new) : '' }) },
  ] as const), [total, t])

  const toggleTab = useCallback((id: ActiveId) => {
    setActiveId(id)
    pagerViewRef.current?.setPage(TABS.findIndex(tab => tab == id))
  }, [])

  const onPageSelected = useCallback(({ nativeEvent }: PagerViewOnPageSelectedEvent) => {
    setActiveId(TABS[nativeEvent.position])
  }, [])

  const setHotTotal = useCallback((value: number) => {
    setTotal(prev => ({ ...prev, hot: value }))
  }, [])
  const setNewTotal = useCallback((value: number) => {
    setTotal(prev => ({ ...prev, new: value }))
  }, [])

  const close = useCallback(() => {
    hideCommentSheet()
    onHide()
  }, [onHide])

  const refreshComment = useCallback(() => {
    const latest = getPlayerMusicInfo()
    if (!latest) return
    if (musicInfo && musicInfo.id == latest.id) {
      toast(t('comment_refresh', { name: latest.name }))
      return
    }
    setMusicInfo(latest)
  }, [musicInfo, t])

  const handleSend = () => {
    toast('评论发表功能暂未开放，可到对应音源 App 里评论')
  }

  const onlineInfo = musicInfo && musicInfo.source != 'local' ? musicInfo : null
  // 当前选中来源对应的歌曲信息（默认正在播放的音源）
  const activeOnlineInfo = useMemo(() => {
    if (!onlineInfo) return null
    return (commentSources.find(s => s.source === activeSource) ?? commentSources[0])?.musicInfo ?? onlineInfo
  }, [onlineInfo, commentSources, activeSource])
  const cover = (musicInfo as any)?.pic as string | undefined
  const currentTotal = activeId == 'hot' ? total.hot : total.new

  return (
    <Modal ref={modalRef} blur={false} bgColor="rgba(30, 16, 26, 0.40)" onHide={onHide}>
      <KeyboardAvoidingView
        style={styles.keyboardHost}
        behavior={Platform.OS == 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.sheet,
            {
              height: sheetHeight,
              backgroundColor: surface,
              borderColor: c.glassBorderSoft,
            },
          ]}
        >
          <GlassPanel />
          <View style={styles.grabberWrap} pointerEvents="none">
            <View style={[styles.grabber, { backgroundColor: c.separatorStrong }]} />
          </View>

          <View style={styles.header}>
            {cover
              ? <Image url={cover} style={styles.headerPic} />
              : null}
            <View style={styles.headerText}>
              <Text size={10.5} color={c.label3} style={styles.headerLabel}>
                {currentTotal ? `评论 · 共 ${currentTotal} 条` : '评论'}
              </Text>
              <Text size={16} color={c.label} style={styles.headerTitle} numberOfLines={1}>
                {musicInfo ? musicInfo.name : '未在播放'}
              </Text>
              {musicInfo?.singer
                ? <Text size={11} color={c.label3} style={styles.headerSub} numberOfLines={1}>{musicInfo.singer}</Text>
                : null}
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: c.fill }]}
              activeOpacity={0.7}
              onPress={close}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="关闭评论"
            >
              <Icon name="close" size={12} color={c.label2} />
            </TouchableOpacity>
          </View>

          {commentSources.length > 1
            ? (
              <View style={styles.sourceRow}>
                {commentSources.map(({ source }) => {
                  const isActive = activeSource === source
                  return (
                    <TouchableOpacity
                      key={source}
                      style={[
                        styles.sourceChip,
                        isActive
                          ? { backgroundColor: c.accentSoft, borderColor: c.accent }
                          : { backgroundColor: c.fill, borderColor: c.glassBorderSoft },
                      ]}
                      activeOpacity={0.7}
                      onPress={() => { setActiveSource(source) }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={`切换评论来源 ${t(`source_real_${source}`)}`}
                    >
                      <Text size={11.5} color={isActive ? c.accentText : c.label2}>{t(`source_real_${source}`)}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            )
            : null}

          <View style={styles.tabRow}>
            <View style={[styles.tabs, { backgroundColor: c.fill }]}>
              {tabs.map(({ id, label }) => {
                const isActive = activeId == id
                return (
                  <TouchableOpacity
                    key={id}
                    style={[
                      styles.tab,
                      isActive
                        ? [styles.tabActive, { backgroundColor: theme.isDark ? '#3A2E3F' : '#FFFFFF', borderColor: c.glassBorderSoft }]
                        : null,
                    ]}
                    activeOpacity={0.7}
                    onPress={() => { toggleTab(id) }}
                  >
                    <Text size={12.5} color={isActive ? c.accentText : c.label3} style={isActive ? styles.tabActiveText : undefined} numberOfLines={1}>{label}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>
            <TouchableOpacity
              style={[styles.refreshBtn, { backgroundColor: c.fill }]}
              activeOpacity={0.6}
              onPress={refreshComment}
              accessibilityRole="button"
              accessibilityLabel="刷新评论"
            >
              <Icon name="available_updates" size={14} color={c.label2} />
            </TouchableOpacity>
          </View>

          <View style={[styles.body, { borderTopColor: c.separator }]}>
            {
              onlineInfo
                ? (
                  <PagerView
                    ref={pagerViewRef}
                    onPageSelected={onPageSelected}
                    style={styles.pagerView}
                  >
                    <View collapsable={false} style={styles.page}>
                      <HotPage activeId={activeId} musicInfo={activeOnlineInfo ?? onlineInfo} onUpdateTotal={setHotTotal} />
                    </View>
                    <View collapsable={false} style={styles.page}>
                      <NewPage activeId={activeId} musicInfo={activeOnlineInfo ?? onlineInfo} onUpdateTotal={setNewTotal} />
                    </View>
                  </PagerView>
                  )
                : (
                  <View style={styles.unsupported}>
                    <Text size={12.5} color={c.label3}>{musicInfo ? t('comment_not support') : '播放一首歌就能在这里看评论'}</Text>
                  </View>
                  )
            }
          </View>

          <View style={[styles.inputBar, { borderTopColor: c.separator }]}>
            <View style={[styles.inputWrap, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}>
              <Icon name="comment" size={13} color={c.label3} />
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="说点什么..."
                placeholderTextColor={c.label3}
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
              <Text size={12.5} color={draft.trim() ? '#fff' : c.label3} style={styles.sendText}>发送</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export default CommentSheet

/** 全局宿主：挂在播放页根部 */
export const CommentSheetHost = () => {
  const [visible, setVisible] = useState(getCommentSheetState().visible)

  useEffect(() => {
    return subscribeCommentSheet(() => {
      setVisible(getCommentSheetState().visible)
    })
  }, [])

  const handleHide = useCallback(() => {
    hideCommentSheet()
    setVisible(false)
  }, [])

  return <CommentSheet visible={visible} onHide={handleHide} />
}

const styles = createStyle({
  keyboardHost: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  sheet: {
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#1A2540',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.24,
    shadowRadius: 30,
    elevation: 18,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 9,
    paddingBottom: 3,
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
    gap: 11,
    paddingLeft: 18,
    paddingRight: 14,
    paddingTop: 2,
    paddingBottom: 10,
  },
  headerPic: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(120, 90, 110, 0.18)',
  },
  headerText: {
    flex: 1,
    paddingRight: 10,
  },
  headerLabel: {
    letterSpacing: 0.6,
  },
  headerTitle: {
    fontWeight: '800',
    marginTop: 3,
    letterSpacing: 0.2,
  },
  headerSub: {
    marginTop: 2,
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 15,
    paddingBottom: 8,
  },
  sourceChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 15,
    paddingBottom: 10,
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
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  tabActive: {
    shadowColor: '#1E2A44',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  tabActiveText: {
    fontWeight: '700',
  },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pagerView: {
    flex: 1,
  },
  page: {
    flex: 1,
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
    paddingTop: 9,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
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

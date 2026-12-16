import { memo, useCallback, useMemo, useRef } from 'react'
import {
  Animated, Image, Linking, StyleSheet, TouchableOpacity, View,
  type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView,
} from 'react-native'

import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import ListGlassCard from '@/components/common/ListGlassCard'
import ScrollFold, { FOLD_PRESET } from '@/components/common/ScrollFold'
import BounceTouchable from '@/components/common/BounceTouchable'
import { useScrollBoundaryBounce } from '@/utils/scrollBounce'
import { clipboardWriteText, createStyle, isHorizontalMode, toast } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import { useUserApiList } from '@/store/userApi'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { solidCardColor } from '@/theme/cardColors'
import apiSourceInfo from '@/utils/musicSdk/api-source-info'
import { getAppIconSource } from '@/config/appIcons'
import { PANEL_GROUPS, type PanelId, type PanelMeta } from './panels'
import { reportScroll } from '@/utils/scrollDirection'
import { useWindowSize } from '@/utils/hooks'

const APP_VERSION = process.versions.app
const CONTACT_EMAIL = '1974522740@qq.com'

/** 记住滚动位置：从二级页返回时恢复 */
let savedScrollY = 0

/** 设置页底部留白：让最后一张卡能滑到屏幕中部，避开悬浮播放条 */
const BOTTOM_PADDING = 168

const FOLD = FOLD_PRESET.settings
// 原生驱动滚动值 + Animated.ScrollView：堆叠插值全在 UI 线程
const AnimatedScrollView = Animated.ScrollView

/** 固定块高（含 marginBottom）：不再逐帧 onLayout 测量，滚动零 setState */
const HEAD_H = 40
const CARD_H = 70
const CARD_BODY_H = CARD_H - 10
const CONTENT_TOP = 4

const DesktopLyricValue = memo(() => {
  const enable = useSettingValue('desktopLyric.enable')
  const c = useParallaxColors()
  return <Text style={styles.cardValue} size={12} color={c.label2}>{enable ? '已开启' : '已关闭'}</Text>
})

const SplashValue = memo(() => {
  const enable = useSettingValue('common.showSplashSlogan')
  const c = useParallaxColors()
  return <Text style={styles.cardValue} size={12} color={c.label2}>{enable ? '已开启' : '已关闭'}</Text>
})

const ValueSlot = memo(({ id }: { id: PanelId }) => {
  switch (id) {
    case 'desktop_lyric': return <DesktopLyricValue />
    case 'splash': return <SplashValue />
    default: return null
  }
})

const Card = memo(({ meta, onPress }: { meta: PanelMeta, onPress: (id: PanelId) => void }) => {
  const c = useParallaxColors()
  const handlePress = useCallback(() => { onPress(meta.id) }, [meta.id, onPress])
  return (
    <BounceTouchable style={styles.card} onPress={handlePress}>
      <View style={[styles.tile, { backgroundColor: meta.color }]}>
        {
          meta.badge
            ? <Text style={styles.badge} size={12.5} color="#fff">{meta.badge}</Text>
            : <Icon name={meta.icon!} size={21} color="#fff" />
        }
      </View>
      <View style={styles.cardTextWrap}>
        <Text style={styles.cardTitle} size={15} color={c.label} numberOfLines={1}>{meta.title}</Text>
        <Text style={styles.cardDesc} size={11.5} color={c.label2} numberOfLines={1}>{meta.desc}</Text>
      </View>
      <ValueSlot id={meta.id} />
      <Icon name="chevron-right" size={14} color={c.chevron} style={styles.chevron} />
    </BounceTouchable>
  )
})

type Block =
  | { key: string, kind: 'head', title: string, top: number }
  | { key: string, kind: 'card', meta: PanelMeta, top: number }
  | { key: string, kind: 'footer', top: number }

/**
 * 顶部固定的应用信息卡：不参与滚动，始终钉在设置页最上方。
 */
const AppHeaderCard = memo(({ color, compact, sourceName, isDark, onPress, onPressIcon }: {
  color: string
  compact: boolean
  sourceName: string
  isDark: boolean
  onPress: () => void
  onPressIcon: () => void
}) => {
  const c = useParallaxColors()
  const appIcon = useSettingValue('theme.appIcon')
  return (
    <ListGlassCard radius={18} solidColor={solidCardColor(color, isDark)} style={styles.appCard}>
      <BounceTouchable
        style={[styles.appCardInner, compact ? styles.appCardInnerCompact : null]}
        onPress={onPress}
      >
        <TouchableOpacity onPress={onPressIcon} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="更换软件图标">
          <Image source={getAppIconSource(appIcon)} style={styles.appIcon} resizeMode="contain" />
        </TouchableOpacity>
        <View style={styles.appInfo}>
          <Text style={styles.appName} size={17} color={c.label} numberOfLines={1}>Synpair</Text>
          <Text style={styles.appVer} size={11.5} color={c.label2} numberOfLines={1}>{APP_VERSION ? `v${APP_VERSION}` : ''}</Text>
        </View>
        <View style={styles.appRight}>
          <Text style={styles.appRightLabel} size={10.5} color={c.label2}>当前音源</Text>
          <Text style={styles.appRightValue} size={12.5} color={c.label} numberOfLines={1}>{sourceName}</Text>
        </View>
        <Icon name="chevron-right" size={13} color={c.chevron} />
      </BounceTouchable>
    </ListGlassCard>
  )
})

/**
 * 设置首页：按参考视频 fold_ref.mp4 还原的「顶部钉住堆叠」。
 *
 * - 顶部应用信息卡固定；
 * - 分组标题 / 设置卡 / 页脚顺序平铺，滚动时**真实卡片本身**在视口顶部
 *   被钉住、逐层叠压，上层盖住下层（卡片不透明，天然不串字）；
 * - 只有顶部堆叠、纯 translateY、无缩放/透明/阴影/遮罩，滚回顶部逐张摊开；
 * - 块坐标由固定高度算出，**滚动全程零 setState、零测量**（根治掉帧）；
 * - 二级/三级/四级子页面保持「全部展开、不折叠」。
 */
export default memo(({ onOpen }: { onOpen: (id: PanelId) => void }) => {
  const c = useParallaxColors()
  const { isDark } = useTheme()
  const { width, height } = useWindowSize()
  const compact = isHorizontalMode(width, height) || height < 640
  const apiSource = useSettingValue('common.apiSource')
  const userApiList = useUserApiList()
  const sourceName = apiSourceInfo.find(s => s.id == apiSource)?.name ??
    userApiList.find(s => s.id === apiSource)?.name ??
    '未选择'

  const scrollRef = useRef<ScrollView>(null)
  const restoredRef = useRef(false)
  // 滚动位置：原生驱动，直接喂给每张卡的堆叠插值
  const scrollY = useRef(new Animated.Value(0)).current
  // 划到顶 / 到底轻轻弹一下（边界回弹）
  const { bounceY, onScrollEndDrag, onMomentumScrollEnd } = useScrollBoundaryBounce()

  // 板块坐标一次算好：固定块高，不再逐帧 onLayout 测量 setState
  const blocks = useMemo<Block[]>(() => {
    const list: Block[] = []
    let y = CONTENT_TOP
    for (const group of PANEL_GROUPS) {
      list.push({ key: `__head_${group.title}`, kind: 'head', title: group.title, top: y })
      y += HEAD_H
      for (const item of group.items) {
        list.push({ key: item.id, kind: 'card', meta: item, top: y })
        y += CARD_H
      }
    }
    list.push({ key: '__footer', kind: 'footer', top: y })
    return list
  }, [])

  const openMail = useCallback(() => {
    Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch(() => {
      clipboardWriteText(CONTACT_EMAIL)
      toast('没有找到邮件应用，邮箱已复制')
    })
  }, [])

  const copyMail = useCallback(() => {
    clipboardWriteText(CONTACT_EMAIL)
    toast('邮箱已复制')
  }, [])

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    savedScrollY = e.nativeEvent.contentOffset.y
    reportScroll(e.nativeEvent.contentOffset.y)
  }, [])

  const handleContentSizeChange = useCallback(() => {
    if (restoredRef.current) return
    restoredRef.current = true
    if (savedScrollY <= 0) return
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: savedScrollY, animated: false })
    })
  }, [])

  const renderBlock = (block: Block, index: number) => {
    let child: React.ReactNode
    switch (block.kind) {
      case 'head':
        child = (
          <View style={styles.groupTitleRow}>
            <View style={[styles.groupTitleBar, { backgroundColor: c.accent }]} />
            <Text style={styles.groupTitle} size={14} color={c.accentText}>{block.title}</Text>
          </View>
        )
        break
      case 'card': {
        const cardColor = solidCardColor(block.meta.color ?? '#4E7FE8', isDark)
        child = (
          <ScrollFold
            scrollY={scrollY}
            baseOffset={block.top}
            itemHeight={CARD_BODY_H}
            stackIndex={index}
            preset={FOLD}
          >
            {/* 不放入场动画：进入设置页所有卡片静止呈现；点击由 Card 内的
                BounceTouchable 提供「点哪个弹哪个」的轻弹反馈 */}
            <ListGlassCard radius={18} solidColor={cardColor} style={styles.stackCard}>
              <Card meta={block.meta} onPress={onOpen} />
            </ListGlassCard>
          </ScrollFold>
        )
        break
      }
      case 'footer':
        child = (
          <View style={[styles.footer, compact ? styles.footerCompact : null]}>
            <TouchableOpacity
              style={[styles.mailBtn, { borderColor: c.accentSoft, backgroundColor: c.accentSoft }]}
              activeOpacity={0.6}
              onPress={openMail}
              onLongPress={copyMail}
            >
              <Icon name="comment" size={14} color={c.accentText} />
              <Text size={13} color={c.accentText} style={styles.mailText}>{CONTACT_EMAIL}</Text>
            </TouchableOpacity>
            <Text size={10.5} color={c.label3}>
              {`Synpair${APP_VERSION ? ` · v${APP_VERSION}` : ''} · 点按写邮件 · 长按复制`}
            </Text>
          </View>
        )
        break
    }
    return <View key={block.key} style={styles.block}>{child}</View>
  }

  const openSourceManage = useCallback(() => { onOpen('source_manage') }, [onOpen])

  return (
    <View style={styles.page}>
      {/* 固定头部：应用信息卡不随下方列表滚动 */}
      <View style={styles.fixedHeader}>
        <AppHeaderCard
          color="#4A6FE3"
          compact={compact}
          sourceName={sourceName}
          isDark={isDark}
          onPress={openSourceManage}
          onPressIcon={() => { onOpen('app_icon') }}
        />
      </View>
      <View style={styles.scrollAreaWrap}>
        <AnimatedScrollView
          ref={scrollRef}
          style={[styles.scrollArea, { transform: [{ translateY: bounceY }] }]}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: BOTTOM_PADDING }]}
          keyboardShouldPersistTaps="always"
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            {
              useNativeDriver: true,
              listener: handleScroll,
            },
          )}
          onScrollEndDrag={onScrollEndDrag}
          onMomentumScrollEnd={onMomentumScrollEnd}
          onContentSizeChange={handleContentSizeChange}
        >
          {blocks.map(renderBlock)}
        </AnimatedScrollView>
      </View>
    </View>
  )
})

const styles = createStyle({
  page: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  fixedHeader: {
    paddingHorizontal: 15,
    paddingTop: 6,
    paddingBottom: 2,
  },
  scrollAreaWrap: {
    flex: 1,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 15,
    paddingTop: CONTENT_TOP,
  },
  block: {
    marginBottom: 10,
  },
  appCard: {},
  appCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  appCardInnerCompact: {
    paddingVertical: 6,
  },
  appIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    marginRight: 12,
  },
  appInfo: {
    flex: 1,
  },
  appName: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  appVer: {
    marginTop: 3,
  },
  appRight: {
    alignItems: 'flex-end',
    marginRight: 6,
    maxWidth: 110,
  },
  appRightLabel: {},
  appRightValue: {
    marginTop: 2,
    fontWeight: '600',
  },
  groupTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 6,
    paddingTop: 8,
    paddingBottom: 3,
  },
  groupTitleBar: {
    width: 3.5,
    height: 14,
    borderRadius: 2,
  },
  groupTitle: {
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  stackCard: {},
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  tile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  badge: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  cardTextWrap: {
    flex: 1,
    paddingRight: 8,
  },
  cardTitle: {
    fontWeight: '600',
  },
  cardDesc: {
    marginTop: 2,
  },
  cardValue: {
    marginRight: 4,
  },
  chevron: {
    marginLeft: 2,
  },
  footer: {
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  footerCompact: {
    gap: 3,
  },
  mailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#5A84E720',
    backgroundColor: '#5A84E714',
  },
  mailText: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
})

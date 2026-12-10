import { memo, useCallback, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'

import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import ErrorBoundary from '@/components/common/ErrorBoundary'
import Modal, { type ModalType } from '@/components/common/Modal'
import { GlassPanel } from '@/components/common/GlassBlur'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'
import { PANEL_MAP, PanelBody, type PanelId } from './panels'

/**
 * 设置二级页
 * - 不再使用整条矩形导航条：左上角是一枚悬浮圆形返回键
 * - 大标题 + 说明直接铺在背景上，不再套一块方角卡片
 * - 滚动后顶部浮出一枚圆角标题胶囊，随时能返回
 */
export default memo(({ id, onBack, onOpenLog, onOpenSourceCheck }: {
  id: PanelId
  onBack: () => void
  onOpenLog: () => void
  onOpenSourceCheck: () => void
}) => {
  const meta = PANEL_MAP[id]
  const c = useParallaxColors()
  const bottomScrollPadding = useBottomScrollPadding()
  const [scrolled, setScrolled] = useState(false)
  const introRef = useRef<ModalType>(null)

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y
    // 二级页同样上报滚动方向：往下滑收起迷你播放条 / Dock，往上滑或回顶展开
    reportScroll(y)
    const next = y > 54
    setScrolled(prev => prev === next ? prev : next)
  }, [])

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottomScrollPadding }]}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={handleScroll}
        // 面板里嵌了滑块 / 胶囊等控件，开启嵌套滚动避免纵向手势被吃掉
        nestedScrollEnabled
        overScrollMode="never"
      >
        {/* 大标题区：纯文字排版，无卡片/无边框 */}
        <View style={styles.head}>
          <View style={styles.headText}>
            <Text style={styles.title} size={27} color={c.label} numberOfLines={1}>{meta.title}</Text>
            <View style={styles.descRow}>
              <Text style={styles.desc} size={12} color={c.label2} numberOfLines={1}>{meta.desc}</Text>
              {/* 介绍：点一下弹出这一组设置到底在管什么，避免一律靠猜 */}
              <TouchableOpacity
                style={[styles.introBtn, { backgroundColor: c.fill }]}
                activeOpacity={0.65}
                onPress={() => { introRef.current?.setVisible(true) }}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`${meta.title}介绍`}
              >
                <Icon name="info" size={11} color={c.label2} />
              </TouchableOpacity>
            </View>
          </View>
          <View style={[styles.tile, { backgroundColor: meta.color }]}>
            {
              meta.badge
                ? <Text style={styles.badge} size={14.5} color="#fff">{meta.badge}</Text>
                : <Icon name={meta.icon!} size={22} color="#fff" />
            }
          </View>
        </View>

        <ErrorBoundary name={`setting_panel_${id}`}>
          <PanelBody id={id} onOpenLog={onOpenLog} onOpenSourceCheck={onOpenSourceCheck} />
        </ErrorBoundary>
      </ScrollView>

      {/* 悬浮返回键（常驻，圆形） */}
      <View pointerEvents="box-none" style={styles.floatLayer}>
        <TouchableOpacity
          style={[styles.backBtn, {
            backgroundColor: scrolled ? c.glassStrong : c.glassCard,
            borderColor: scrolled ? c.glassBorderSoft : c.accent,
            shadowColor: c.glassShadow,
          }]}
          activeOpacity={0.6}
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="返回设置"
        >
          <Icon name="chevron-left-2" size={17} color={c.accentText} />
        </TouchableOpacity>

        {scrolled
          ? (
            <View pointerEvents="none" style={styles.pillWrap}>
              <View style={[styles.titlePill, { backgroundColor: c.glassStrong, borderColor: c.glassBorderSoft, shadowColor: c.glassShadow }]}>
                <View style={[styles.pillDot, { backgroundColor: meta.color }]} />
                <Text size={12.5} color={c.label} style={styles.pillText} numberOfLines={1}>{meta.title}</Text>
              </View>
            </View>
            )
          : null}
      </View>

      {/* 介绍弹窗：毛玻璃底由 Modal 统一提供 */}
      <Modal ref={introRef} bgColor="rgba(18, 14, 28, 0.22)">
        <View style={styles.introHost} pointerEvents="box-none">
          <View
            style={[styles.introCard, {
              backgroundColor: c.glassStrong,
              borderColor: c.glassBorderSoft,
              shadowColor: c.glassShadow,
            }]}
          >
            <GlassPanel />
            <View style={styles.introHead}>
              <View style={[styles.introIcon, { backgroundColor: meta.color }]}>
                {meta.badge
                  ? <Text size={12} color="#fff" style={styles.badge}>{meta.badge}</Text>
                  : <Icon name={meta.icon!} size={16} color="#fff" />}
              </View>
              <Text size={17} color={c.label} style={styles.introTitle} numberOfLines={1}>{meta.title}</Text>
            </View>
            <Text size={13} color={c.label2} style={styles.introBody}>{meta.intro}</Text>
            <TouchableOpacity
              style={[styles.introOk, { backgroundColor: c.accentSoft }]}
              activeOpacity={0.65}
              onPress={() => { introRef.current?.setVisible(false) }}
            >
              <Text size={13} color={c.accentText} style={styles.introOkText}>知道了</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  )
})

const styles = createStyle({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 54,
    // 平板横屏：内容限宽并居中，避免设置项被横向拉满整屏、观感失衡
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 18,
  },
  headText: {
    flex: 1,
    paddingRight: 10,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  desc: {
    marginTop: 4,
  },
  descRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  introBtn: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  introHost: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
  introCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 26,
  },
  introHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  introIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introTitle: {
    flex: 1,
    fontWeight: '800',
  },
  introBody: {
    lineHeight: 21,
  },
  introOk: {
    marginTop: 18,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introOkText: {
    fontWeight: '700',
  },
  tile: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  floatLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  pillWrap: {
    position: 'absolute',
    top: 8,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  backBtn: {
    position: 'absolute',
    top: 8,
    left: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.30,
    shadowRadius: 8,
  },
  titlePill: {
    maxWidth: '58%',
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pillText: {
    fontWeight: '700',
  },
})

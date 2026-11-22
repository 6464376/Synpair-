import { memo, useCallback, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'

import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import ErrorBoundary from '@/components/common/ErrorBoundary'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import { PANEL_MAP, PanelBody, type PanelId } from './panels'

/**
 * 设置二级页
 * - 不再使用整条矩形导航条：左上角是一枚悬浮圆形返回键
 * - 大标题 + 说明直接铺在背景上，不再套一块方角卡片
 * - 滚动后顶部浮出一枚圆角标题胶囊，随时能返回
 */
export default memo(({ id, onBack, onOpenLog }: { id: PanelId, onBack: () => void, onOpenLog: () => void }) => {
  const meta = PANEL_MAP[id]
  const c = useParallaxColors()
  const [scrolled, setScrolled] = useState(false)

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = e.nativeEvent.contentOffset.y > 54
    setScrolled(prev => prev === next ? prev : next)
  }, [])

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={handleScroll}
      >
        {/* 大标题区：纯文字排版，无卡片/无边框 */}
        <View style={styles.head}>
          <View style={styles.headText}>
            <Text style={styles.title} size={27} color={c.label} numberOfLines={1}>{meta.title}</Text>
            <Text style={styles.desc} size={12} color={c.label2} numberOfLines={1}>{meta.desc}</Text>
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
          <PanelBody id={id} onOpenLog={onOpenLog} />
        </ErrorBoundary>
      </ScrollView>

      {/* 悬浮返回键（常驻，圆形） */}
      <View pointerEvents="box-none" style={styles.floatLayer}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: scrolled ? c.glassStrong : c.glassCard, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.6}
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="返回设置"
        >
          <Icon name="back-2" size={15} color={c.accentText} />
        </TouchableOpacity>

        {scrolled
          ? (
            <View pointerEvents="none" style={styles.pillWrap}>
              <View style={[styles.titlePill, { backgroundColor: c.glassStrong, borderColor: c.glassBorderSoft }]}>
                <View style={[styles.pillDot, { backgroundColor: meta.color }]} />
                <Text size={12.5} color={c.label} style={styles.pillText} numberOfLines={1}>{meta.title}</Text>
              </View>
            </View>
          )
          : null}
      </View>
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
    paddingBottom: 110,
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
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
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

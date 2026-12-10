import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import ErrorBoundary from '@/components/common/ErrorBoundary'
import { useStatusbarHeight } from '@/store/common/hook'
import { registerBackInterceptor } from '@/core/backHandler'
import LogPage from '@/screens/Home/Views/Setting/settings/Other/LogPage'
import SourceCheckPage from '@/screens/Home/Views/Setting/settings/Player/SourceCheckPage'
import {
  PANEL_GROUPS,
  PANEL_MAP,
  PanelBody,
  type PanelId,
} from '@/screens/Home/Views/Setting/Vertical/panels'
import BigHeader from '../../components/BigHeader'
import { useAppleColors, AM_FONT, AM_SPACE, AM_RADIUS } from '../../tokens'

const APP_VERSION = process.versions.app

/** 设置（Apple Music 风格）：iOS grouped 目录 + 详情复用 PanelBody */
export default () => {
  const c = useAppleColors()
  const statusBarHeight = useStatusbarHeight()
  const [panel, setPanel] = useState<PanelId | null>(null)
  const [showLog, setShowLog] = useState(false)
  const [showSourceCheck, setShowSourceCheck] = useState(false)

  // 目录列表滚动位置：进入详情/日志/音源检查会卸载目录 ScrollView，返回时恢复原位置
  const listScrollRef = useRef<ScrollView>(null)
  const listScrollYRef = useRef(0)

  const openPanel = useCallback((id: PanelId) => { setPanel(id) }, [])
  const handleOpenLog = useCallback(() => { setShowLog(true) }, [])
  const handleOpenSourceCheck = useCallback(() => { setShowSourceCheck(true) }, [])

  // 二级/三级页面打开时拦截系统返回，逐级退回，而不是切走标签
  const inSubPage = panel != null || showLog || showSourceCheck
  useEffect(() => {
    if (!inSubPage) return
    return registerBackInterceptor({
      priority: 10,
      handle: () => {
        if (showSourceCheck) { setShowSourceCheck(false); return true }
        if (showLog) { setShowLog(false); return true }
        if (panel) { setPanel(null); return true }
        return false
      },
    })
  }, [inSubPage, showSourceCheck, showLog, panel])

  // 目录列表重新挂载后，恢复到离开前的位置（而不是回到顶端）
  const listMounted = panel == null && !showLog && !showSourceCheck
  useEffect(() => {
    if (!listMounted) return
    requestAnimationFrame(() => {
      listScrollRef.current?.scrollTo({ y: listScrollYRef.current, animated: false })
    })
  }, [listMounted])

  if (showSourceCheck) {
    return (
      <View style={[styles.container, { backgroundColor: c.groupedBackground }]}>
        <View style={{ height: statusBarHeight }} />
        <SourceCheckPage onBack={() => { setShowSourceCheck(false) }} />
      </View>
    )
  }

  if (showLog) {
    return (
      <View style={[styles.container, { backgroundColor: c.groupedBackground }]}>
        <View style={{ height: statusBarHeight }} />
        <LogPage onBack={() => { setShowLog(false) }} />
      </View>
    )
  }

  // ---- 详情 ----
  if (panel) {
    const meta = PANEL_MAP[panel]
    return (
      <View style={[styles.container, { backgroundColor: c.groupedBackground }]}>
        <View style={[styles.detailHead, { paddingTop: statusBarHeight + 8 }]}>
          <TouchableOpacity onPress={() => { setPanel(null) }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="chevron-left-2" size={26} color={c.accent} />
          </TouchableOpacity>
          <Text size={AM_FONT.title} color={c.label} style={styles.detailTitle} numberOfLines={1}>{meta.title}</Text>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 140, paddingHorizontal: AM_SPACE.page }}>
          <ErrorBoundary name={`apple_setting_${panel}`}>
            <PanelBody id={panel} onOpenLog={handleOpenLog} onOpenSourceCheck={handleOpenSourceCheck} />
          </ErrorBoundary>
        </ScrollView>
      </View>
    )
  }

  // ---- 目录 ----
  return (
    <View style={[styles.container, { backgroundColor: c.groupedBackground }]}>
      <ScrollView
        ref={listScrollRef}
        onScroll={e => { listScrollYRef.current = e.nativeEvent.contentOffset.y }}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        <BigHeader title="设置" />

        {PANEL_GROUPS.map(group => (
          <View key={group.title} style={{ marginTop: 4 }}>
            <Text size={AM_FONT.footnote} color={c.secondary} style={styles.groupHead}>{group.title}</Text>
            <View style={[styles.group, { backgroundColor: c.card }]}>
              {group.items.map((meta, index) => (
                <View key={meta.id}>
                  {index > 0 ? <View style={[styles.divider, { backgroundColor: c.separator }]} /> : null}
                  <TouchableOpacity activeOpacity={0.6} onPress={() => { openPanel(meta.id) }} style={styles.row}>
                    <View style={[styles.tile, { backgroundColor: meta.color }]}>
                      {meta.badge
                        ? <Text size={12} color="#fff" style={styles.badge}>{meta.badge}</Text>
                        : <Icon name={meta.icon!} size={17} color="#fff" />}
                    </View>
                    <View style={styles.rowText}>
                      <Text size={AM_FONT.body} color={c.label} style={styles.rowTitle} numberOfLines={1}>{meta.title}</Text>
                      <Text size={AM_FONT.footnote} color={c.secondary} style={{ marginTop: 2 }} numberOfLines={1}>{meta.desc}</Text>
                    </View>
                    <Icon name="chevron-right" size={15} color={c.tertiary} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        ))}

        <Text size={AM_FONT.footnote} color={c.tertiary} style={styles.footer}>
          {`Synpair${APP_VERSION ? ` · v${APP_VERSION}` : ''}`}
        </Text>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  group: {
    borderRadius: AM_RADIUS.card,
    overflow: 'hidden',
    marginHorizontal: AM_SPACE.page,
  },
  groupHead: {
    paddingHorizontal: AM_SPACE.page + 4,
    paddingBottom: 8,
    paddingTop: AM_SPACE.sectionHead,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  tile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 58,
  },
  footer: {
    textAlign: 'center',
    marginTop: 28,
  },
  detailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: AM_SPACE.page - 6,
    paddingBottom: 8,
  },
  detailTitle: {
    flex: 1,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
})

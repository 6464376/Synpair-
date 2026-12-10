import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { clipboardWriteText, createStyle, toast } from '@/utils/tools'
import { openFolder } from '@/utils/nativeModules/utils'
import { showMiniSheet } from '@/core/miniSheet'
import {
  clearLogs,
  exportLogs,
  formatTime,
  getExportDir,
  getLastExportLabel,
  getLogEntries,
  LOG_CATEGORIES,
  LOG_CATEGORY_LABELS,
  type LogCategory,
  type LogEntry,
} from '@/utils/log'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'
import { formatSelfCheckReport, runSelfCheck, type SelfCheckResult } from '@/core/selfCheck'

const MONO = 'monospace'

const FILTERS: Array<{ id: 'all' | LogCategory, label: string }> = [
  { id: 'all', label: '全部' },
  ...LOG_CATEGORIES.map(cat => ({ id: cat, label: LOG_CATEGORY_LABELS[cat] })),
]

type FilterId = typeof FILTERS[number]['id']

const categoryLabel = (cat: LogCategory) => LOG_CATEGORY_LABELS[cat] ?? cat

const levelTint = (level: LogEntry['level'], isDark: boolean) => {
  if (level === 'error') return isDark ? '#FF6B60' : '#D9483F'
  if (level === 'warn') return isDark ? '#F2A94E' : '#D98324'
  return isDark ? '#8AB0FF' : '#4C7EF3'
}

export default memo(({ onBack }: { onBack: () => void }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const bottomScrollPadding = useBottomScrollPadding()

  const [entries, setEntries] = useState<LogEntry[]>([])
  const [filter, setFilter] = useState<FilterId>('all')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [lastExport, setLastExport] = useState(getLastExportLabel())
  const [exportDir, setExportDir] = useState(getExportDir())
  const [checking, setChecking] = useState(false)
  const [checkResult, setCheckResult] = useState<SelfCheckResult | null>(null)

  const reload = useCallback(async() => {
    const list = await getLogEntries()
    setEntries(list)
    setLastExport(getLastExportLabel())
    setLoading(false)
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const filtered = useMemo(() => {
    if (filter === 'all') return entries
    return entries.filter(item => item.cat === filter)
  }, [entries, filter])

  const counts = useMemo(() => {
    const result: Record<LogCategory, number> = { app: 0, source: 0, feature: 0 }
    LOG_CATEGORIES.forEach(cat => { result[cat] = 0 })
    entries.forEach(item => {
      if (result[item.cat] == null) result[item.cat] = 0
      result[item.cat] += 1
    })
    return result
  }, [entries])

  const handleCopyOne = useCallback((item: LogEntry) => {
    clipboardWriteText(`[${formatTime(item.time)}] ${item.level.toUpperCase()} ${categoryLabel(item.cat)}\n${item.msg}`)
    toast('已复制这一条')
  }, [])

  const handleCopyAll = useCallback(() => {
    if (!filtered.length) {
      toast('还没有日志可复制')
      return
    }
    const text = filtered.slice().reverse().map(item =>
      `[${formatTime(item.time)}] ${item.level.toUpperCase()} ${categoryLabel(item.cat)}\n${item.msg}`,
    ).join('\n\n')
    clipboardWriteText(text)
    toast(`已复制 ${filtered.length} 条`)
  }, [filtered])

  const handleExport = useCallback(async() => {
    if (exporting) return
    if (!entries.length) { toast('还没有日志可导出'); return }
    const options = [
      { key: 'all', label: `导出全部（${entries.length} 条）`, icon: 'download-2' },
      ...LOG_CATEGORIES.filter(cat => (counts[cat] ?? 0) > 0).map(cat => ({
        key: cat,
        label: `仅导出「${LOG_CATEGORY_LABELS[cat]}」（${counts[cat]} 条）`,
      })),
    ]
    const scope = await showMiniSheet({
      title: '导出日志',
      subtitle: '选择导出全部，或只导出某一个类别',
      items: options,
    })
    if (!scope) return
    setExporting(true)
    try {
      // Android 10+ 通过 MediaStore 写下载目录，不需要旧式存储权限。
      // 导出函数会在公共目录不可用时自动退回应用私有目录并返回真实路径。
      const result = await exportLogs(scope as LogCategory | 'all')
      if (!result) { toast('该分类下没有可导出的日志'); return }
      setLastExport(getLastExportLabel())
      setExportDir(result.dir)
      const label = scope === 'all' ? '全部日志' : `「${LOG_CATEGORY_LABELS[scope as LogCategory]}」日志`
      if (result.inPublic) toast(`已导出${label} ${result.count} 条到 Download/Synpair/logs`)
      else { clipboardWriteText(result.path); toast('公共目录不可写，已存到应用目录（路径已复制）') }
    } finally { setExporting(false) }
  }, [entries.length, exporting, counts])

  const handleOpenFolder = useCallback(async() => {
    const ok = await openFolder(exportDir)
    if (ok) return
    clipboardWriteText(exportDir)
    toast('已复制文件夹路径，可在文件管理器中打开')
  }, [exportDir])

  /** 整体自检：主动巡检设置、音源、存储、网络、日志，结果直接写进日志 */
  const handleSelfCheck = useCallback(async() => {
    if (checking) return
    setChecking(true)
    try {
      const result = await runSelfCheck()
      setCheckResult(result)
      await reload()
      if (result.errorCount) toast(`自检完成：发现 ${result.errorCount} 个异常`)
      else if (result.warnCount) toast(`自检完成：${result.warnCount} 项需要留意`)
      else toast('自检完成：一切正常')
    } catch (err: any) {
      toast(`自检失败：${err?.message ?? '请重试'}`)
    } finally {
      setChecking(false)
    }
  }, [checking, reload])

  const handleCopyReport = useCallback(() => {
    if (!checkResult) return
    clipboardWriteText(formatSelfCheckReport(checkResult))
    toast('自检结果已复制')
  }, [checkResult])

  const handleClear = useCallback(() => {
    void clearLogs().then(() => {
      toast('日志已清空')
      setEntries([])
      setExpanded({})
    }).catch((err: any) => {
      toast(`清空失败：${err?.message ?? '请检查存储状态'}`)
    })
  }, [])

  const renderItem = useCallback(({ item }: { item: LogEntry }) => {
    const isOpen = expanded[item.id]
    const tint = levelTint(item.level, theme.isDark)
    return (
      <View style={[styles.item, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <View style={styles.itemHead}>
          <View style={[styles.dot, { backgroundColor: tint }]} />
          <Text size={10.5} color={c.label2} style={styles.itemCat}>{categoryLabel(item.cat)}</Text>
          <Text size={10.5} color={c.label3} style={styles.itemTime}>{formatTime(item.time, false)}</Text>
          <TouchableOpacity
            style={[styles.copyBtn, { backgroundColor: c.fill }]}
            activeOpacity={0.6}
            onPress={() => { handleCopyOne(item) }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text size={10.5} color={c.label2} style={styles.copyText}>复制</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => { setExpanded(prev => ({ ...prev, [item.id]: !isOpen })) }}
        >
          <Text
            size={11.5}
            color={c.label2}
            style={styles.itemMsg}
            numberOfLines={isOpen ? undefined : 4}
          >
            {item.msg}
          </Text>
          {!isOpen && item.msg.split('\n').length > 4
            ? <Text size={10} color={c.accentText} style={styles.more}>展开</Text>
            : null}
        </TouchableOpacity>
      </View>
    )
  }, [c, expanded, handleCopyOne, theme.isDark])

  const header = (
    <View>
      {/* 大标题（与设置二级页同一套排版，不再用矩形导航条） */}
      <View style={styles.hero}>
        <View style={styles.heroText}>
          <Text size={27} color={c.label} style={styles.heroTitle}>运行日志</Text>
          <Text size={12} color={c.label2} style={styles.heroDesc}>只记软件、音源、功能这三类问题</Text>
        </View>
        <View style={[styles.heroTile, { backgroundColor: '#5A84E7' }]}>
          <Icon name="list-order" size={18} color="#fff" />
        </View>
      </View>

      {/* 状态说明：现在没有开关，永远只记问题 */}
      <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <View style={styles.statusRow}>
          <View style={styles.statusText}>
            <View style={styles.statusTitleLine}>
              <View style={[styles.statusDot, { backgroundColor: '#3FBF7F' }]} />
              <Text size={14.5} color={c.label} style={styles.statusTitle}>
                只记录出问题的事
              </Text>
            </View>
            <Text size={11} color={c.label2} style={styles.statusDesc}>
              {`共 ${entries.length} 条 · 软件 ${counts.app} · 音源 ${counts.source} · 功能 ${counts.feature}`}
            </Text>
          </View>
        </View>
        <View style={[styles.hairline, { backgroundColor: c.separator }]} />
        <Text size={10.5} color={c.label3} style={styles.statusNote}>
          启动完成、播放成功这类正常流程不记录。只留三类问题：软件（崩溃 / bug / 卡顿）、音源（播放失败 / 切换失败）、功能（下载、歌词、导入导出等失败）。闪退会在下次启动自动存到 Download/Synpair/logs
        </Text>
      </View>

      {/* 操作区 */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.action, { backgroundColor: c.accent }]}
          activeOpacity={0.6}
          onPress={handleSelfCheck}
          disabled={checking}
        >
          {checking
            ? <ActivityIndicator size="small" color="#fff" />
            : <Icon name="available_updates" size={13} color="#fff" />}
          <Text size={12} color="#fff" style={styles.actionText}>{checking ? '自检中…' : '整体自检'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.action, { backgroundColor: c.accentSoft }]}
          activeOpacity={0.6}
          onPress={handleCopyAll}
        >
          <Icon name="share" size={13} color={c.accentText} />
          <Text size={12} color={c.accentText} style={styles.actionText}>复制全部</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.action, { backgroundColor: c.fill }]}
          activeOpacity={0.6}
          onPress={handleExport}
          disabled={exporting}
        >
          {exporting
            ? <ActivityIndicator size="small" color={c.label2} />
            : <Icon name="download-2" size={13} color={c.label} />}
          <Text size={12} color={c.label} style={styles.actionText}>导出…</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.action, { backgroundColor: c.fill }]}
          activeOpacity={0.6}
          onPress={handleOpenFolder}
        >
          <Icon name="sd-card" size={13} color={c.label} />
          <Text size={12} color={c.label} style={styles.actionText}>打开文件夹</Text>
        </TouchableOpacity>
      </View>

      <Text size={10.5} color={c.label3} style={styles.exportHint}>
        {`导出目录 ${exportDir} · 可选择全部或单个类别 · 每 7 天自动全量导出一次 · ${lastExport}`}
      </Text>

      {/* 自检结果：只在跑过之后显示，异常/提醒逐条列出，可直接复制 */}
      {checkResult
        ? (
            <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft, marginBottom: 12 }]}>
              <View style={styles.statusRow}>
                <View style={styles.statusText}>
                  <View style={styles.statusTitleLine}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: checkResult.errorCount ? '#E06A5F' : checkResult.warnCount ? '#E0A14F' : '#3FBF7F' },
                      ]}
                    />
                    <Text size={14.5} color={c.label} style={styles.statusTitle}>
                      {checkResult.errorCount
                        ? `发现 ${checkResult.errorCount} 个异常`
                        : checkResult.warnCount ? `${checkResult.warnCount} 项需要留意` : '一切正常'}
                    </Text>
                  </View>
                  <Text size={11} color={c.label2} style={styles.statusDesc}>
                    {`正常 ${checkResult.okCount} · 提醒 ${checkResult.warnCount} · 异常 ${checkResult.errorCount} · 耗时 ${checkResult.duration}ms`}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.copyBtn, { backgroundColor: c.fill }]}
                  activeOpacity={0.6}
                  onPress={handleCopyReport}
                >
                  <Text size={10.5} color={c.label2} style={styles.copyText}>复制结果</Text>
                </TouchableOpacity>
              </View>
              {checkResult.items.filter(item => item.status !== 'ok').length
                ? (
                    <>
                      <View style={[styles.hairline, { backgroundColor: c.separator }]} />
                      {checkResult.items.filter(item => item.status !== 'ok').map(item => (
                        <View key={item.id} style={styles.checkRow}>
                          <View
                            style={[
                              styles.checkBadge,
                              { backgroundColor: item.status === 'error' ? 'rgba(224,106,95,0.14)' : 'rgba(224,161,79,0.16)' },
                            ]}
                          >
                            <Text size={9.5} color={item.status === 'error' ? '#C24B41' : '#9C6A16'} style={styles.checkBadgeText}>
                              {item.status === 'error' ? '异常' : '提醒'}
                            </Text>
                          </View>
                          <Text size={11.5} color={c.label2} style={styles.checkText}>
                            {`${item.title}：${item.detail}`}
                          </Text>
                        </View>
                      ))}
                    </>
                  )
                : (
                    <Text size={10.5} color={c.label3} style={styles.statusNote}>
                      设置项、音源脚本、存储权限、网络、日志都检查过了，没发现问题。
                    </Text>
                  )}
            </View>
          )
        : null}

      {/* 分类筛选：横向滑动，所有维度都能单独看 */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filters}
        >
          {FILTERS.map(item => {
            const active = item.id === filter
            const count = item.id === 'all' ? entries.length : counts[item.id]
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.65}
                style={[
                  styles.filter,
                  {
                    backgroundColor: active ? c.accentSoft : 'transparent',
                    borderColor: active ? c.accent : c.separator,
                  },
                ]}
                onPress={() => { setFilter(item.id) }}
              >
                <Text size={11.5} color={active ? c.accentText : c.label2} style={active ? styles.filterActive : undefined}>
                  {`${item.label}${count ? ` ${count}` : ''}`}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>
        {entries.length
          ? (
              <TouchableOpacity
                style={styles.clearBtn}
                activeOpacity={0.6}
                onPress={handleClear}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text size={11} color={c.label3}>清空</Text>
              </TouchableOpacity>
            )
          : null}
      </View>
    </View>
  )

  return (
    <View style={styles.container}>
      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={(
          <View style={styles.empty}>
            {loading
              ? <ActivityIndicator size="small" color={c.label3} />
              : (
                  <>
                    <Icon name="leaderboard" size={22} color={c.label3} />
                    <Text size={12} color={c.label3} style={styles.emptyText}>
                      还没有问题记录，说明这段时间一切正常
                    </Text>
                  </>
                )}
          </View>
        )}
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomScrollPadding }]}
        showsVerticalScrollIndicator={false}
        onScroll={e => { reportScroll(e.nativeEvent.contentOffset.y) }}
        scrollEventThrottle={32}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews
      />

      <TouchableOpacity
        style={[styles.backBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
        activeOpacity={0.6}
        onPress={onBack}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel="返回设置"
      >
        <Icon name="chevron-left-2" size={15} color={c.accentText} />
      </TouchableOpacity>
    </View>
  )
})

const styles = createStyle({
  container: {
    flex: 1,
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
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 16,
  },
  heroText: {
    flex: 1,
  },
  heroTitle: {
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroDesc: {
    marginTop: 3,
  },
  heroTile: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 54,
  },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    flex: 1,
    paddingRight: 12,
  },
  statusTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 7,
  },
  statusTitle: {
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  statusDesc: {
    marginTop: 5,
    paddingLeft: 14,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    marginTop: 12,
    marginBottom: 10,
  },
  statusNote: {
    lineHeight: 16,
    paddingRight: 6,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  action: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 96,
    height: 38,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  actionText: {
    fontWeight: '600',
  },
  exportHint: {
    marginTop: 9,
    marginLeft: 2,
    lineHeight: 15,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingBottom: 9,
  },
  checkBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 1,
  },
  checkBadgeText: {
    fontWeight: '700',
  },
  checkText: {
    flex: 1,
    lineHeight: 17,
  },
  filters: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 16,
    marginBottom: 10,
    paddingRight: 4,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterScroll: {
    flex: 1,
  },
  filter: {
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterActive: {
    fontWeight: '600',
  },
  clearBtn: {
    marginLeft: 'auto',
    paddingHorizontal: 4,
  },
  item: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 8,
  },
  itemHead: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  itemCat: {
    fontWeight: '600',
    marginRight: 8,
  },
  itemTime: {
    flex: 1,
    letterSpacing: 0.2,
  },
  copyBtn: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyText: {
    fontWeight: '600',
  },
  itemMsg: {
    fontFamily: MONO,
    lineHeight: 17,
    letterSpacing: 0.1,
  },
  more: {
    marginTop: 4,
    fontWeight: '600',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 10,
  },
  emptyText: {
    lineHeight: 18,
    textAlign: 'center',
  },
})

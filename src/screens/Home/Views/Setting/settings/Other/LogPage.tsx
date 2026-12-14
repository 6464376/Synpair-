import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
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
  LOG_SOURCE_LABELS,
  LOG_SOURCE,
  type LogCategory,
  type LogEntry,
  type LogLevel,
  type LogSource,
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

// 级别语义色（与项目其它地方统一）：
//   错误 = 项目统一错误红、警告 = 项目统一警告橙（这两个是语义色，不跟随主题）；
//   信息 = 跟随主题强调色（c.accentText），"全部级别"用中性灰。
const ERROR_TINT = '#D9483F'
const WARN_TINT = '#D98324'

const LEVEL_FILTERS: Array<{ id: 'all' | LogLevel, label: string, tint?: string, bg?: string }> = [
  { id: 'all', label: '全部级别' },
  { id: 'error', label: '错误', tint: ERROR_TINT, bg: 'rgba(217,72,63,0.12)' },
  { id: 'warn', label: '警告', tint: WARN_TINT, bg: 'rgba(217,131,36,0.12)' },
  { id: 'info', label: '信息' },
]

const SOURCE_FILTERS: Array<{ id: 'all' | LogSource, label: string }> = [
  { id: 'all', label: '全部来源' },
  ...(Object.keys(LOG_SOURCE) as LogSource[]).map(s => ({ id: s as LogSource, label: LOG_SOURCE_LABELS[s] })),
]

const categoryLabel = (cat: LogCategory) => LOG_CATEGORY_LABELS[cat] ?? cat

const sourceLabel = (source?: LogSource) => (source ? LOG_SOURCE_LABELS[source] ?? source : '')

export default memo(({ onBack }: { onBack: () => void }) => {
  const c = useParallaxColors()
  const bottomScrollPadding = useBottomScrollPadding()

  const [entries, setEntries] = useState<LogEntry[]>([])
  const [filter, setFilter] = useState<FilterId>('all')
  const [sourceFilter, setSourceFilter] = useState<'all' | LogSource>('all')
  const [levelFilter, setLevelFilter] = useState<'all' | LogLevel>('all')
  const [keyword, setKeyword] = useState('')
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
    let list = entries
    if (filter !== 'all') list = list.filter(item => item.cat === filter)
    if (sourceFilter !== 'all') list = list.filter(item => item.source === sourceFilter)
    if (levelFilter !== 'all') list = list.filter(item => item.level === levelFilter)
    const kw = keyword.trim().toLowerCase()
    if (kw) {
      list = list.filter(item => {
        const hay = `${item.msg}\n${item.location ?? ''}\n${item.tag ?? ''}\n${sourceLabel(item.source)}`.toLowerCase()
        return hay.includes(kw)
      })
    }
    return list
  }, [entries, filter, sourceFilter, levelFilter, keyword])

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
    const meta = [sourceLabel(item.source), item.location ? `@ ${item.location}` : ''].filter(Boolean).join(' ')
    clipboardWriteText(`[${formatTime(item.time)}] ${item.level.toUpperCase()} ${categoryLabel(item.cat)}${meta ? ' ' + meta : ''}\n${item.msg}`)
    toast('已复制这一条')
  }, [])

  const handleCopyAll = useCallback(() => {
    if (!filtered.length) {
      toast('还没有日志可复制')
      return
    }
    const text = filtered.slice().reverse().map(item => {
      const meta = [sourceLabel(item.source), item.location ? `@ ${item.location}` : ''].filter(Boolean).join(' ')
      return `[${formatTime(item.time)}] ${item.level.toUpperCase()} ${categoryLabel(item.cat)}${meta ? ' ' + meta : ''}\n${item.msg}`
    }).join('\n\n')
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
    const tint = item.level === 'error' ? ERROR_TINT : item.level === 'warn' ? WARN_TINT : c.accentText
    const catLabel = categoryLabel(item.cat)
    const srcLabel = sourceLabel(item.source)
    return (
      <View style={[styles.item, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <View style={styles.itemHead}>
          <View style={[styles.dot, { backgroundColor: tint }]} />
          {/* 大类徽章（软件/音源/功能） */}
          <View style={[styles.catBadge, { backgroundColor: c.fill }]}>
            <Text size={9.5} color={c.label2} style={styles.catBadgeText}>{catLabel}</Text>
          </View>
          {/* 细分来源（播放/歌词/下载…） */}
          {srcLabel
            ? <Text size={10.5} color={c.label} style={styles.itemSource}>{srcLabel}</Text>
            : null}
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
        {item.location
          ? <Text size={10} color={c.accentText} style={styles.itemLocation} numberOfLines={1}>{item.location}</Text>
          : null}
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
  }, [c, expanded, handleCopyOne])

  const header = (
    <View>
      {/* 大标题（与设置二级页同一套排版，不再用矩形导航条） */}
      <View style={styles.hero}>
        <View style={styles.heroText}>
          <Text size={27} color={c.label} style={styles.heroTitle}>运行日志</Text>
          <Text size={12} color={c.label2} style={styles.heroDesc}>每条都带来源与代码位置，可直接定位到具体代码</Text>
        </View>
        <View style={[styles.heroTile, { backgroundColor: c.accent }]}>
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
          启动完成、播放成功这类正常流程不记录。每条日志都自动记录来源（播放 / 歌词 / 下载…）和调用位置（文件:行号），复制或导出后可直接定位到具体代码；cookie / token 等敏感信息会自动打码。闪退会在下次启动自动存到 Download/Synpair/logs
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

      {/* 筛选区标题 */}
      <View style={styles.sectionHead}>
        <Text size={12} color={c.label3} style={styles.sectionTitle}>筛选</Text>
        {(sourceFilter !== 'all' || levelFilter !== 'all' || keyword.trim()) ? (
          <TouchableOpacity onPress={() => { setSourceFilter('all'); setLevelFilter('all'); setKeyword('') }} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
            <Text size={11} color={c.accentText} style={styles.sectionReset}>重置</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* 关键字搜索 + 级别过滤 */}
      <View style={[styles.searchWrap, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <Icon name="search-2" size={14} color={c.label3} />
        <TextInput
          style={[styles.searchInput, { color: c.label }]}
          value={keyword}
          onChangeText={setKeyword}
          placeholder="搜索日志内容、代码位置…"
          placeholderTextColor={c.label3}
          returnKeyType="search"
        />
        {keyword
          ? (
              <TouchableOpacity onPress={() => { setKeyword('') }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Icon name="close" size={13} color={c.label3} />
              </TouchableOpacity>
            )
          : null}
      </View>

      {/* 级别过滤：全部 / 错误 / 警告 / 信息（错误红、警告橙为语义色，信息跟随主题色） */}
      <View style={styles.levelBar}>
        {LEVEL_FILTERS.map(item => {
          const active = item.id === levelFilter
          const tint = item.tint ?? c.accentText
          const bg = item.bg ?? c.accentSoft
          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.65}
              style={[styles.levelChip, { borderColor: active ? tint : c.separator, backgroundColor: active ? bg : 'transparent' }]}
              onPress={() => { setLevelFilter(item.id) }}
            >
              <Text size={11} color={active ? tint : c.label2} style={active ? styles.filterActive : undefined}>{item.label}</Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {/* 细分来源筛选：换行排列，按 14 类来源看 */}
      <View style={styles.sourceBar}>
        {SOURCE_FILTERS.map(item => {
          const active = item.id === sourceFilter
          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.65}
              style={[styles.filter, { backgroundColor: active ? c.accentSoft : 'transparent', borderColor: active ? c.accent : c.separator }]}
              onPress={() => { setSourceFilter(item.id) }}
            >
              <Text size={11} color={active ? c.accentText : c.label2} style={active ? styles.filterActive : undefined}>{item.label}</Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {/* 分类筛选：换行排列，所有维度都能单独看 */}
      <View style={styles.filterBar}>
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
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    marginTop: 8,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 4,
  },
  sectionTitle: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  sectionReset: {
    fontWeight: '600',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    padding: 0,
  },
  levelBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 10,
  },
  levelChip: {
    height: 26,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 10,
  },
  filterBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
    marginTop: 10,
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
  catBadge: {
    height: 20,
    paddingHorizontal: 7,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  catBadgeText: {
    fontWeight: '700',
  },
  itemSource: {
    fontWeight: '600',
    marginRight: 8,
  },
  itemTime: {
    flex: 1,
    letterSpacing: 0.2,
  },
  itemLocation: {
    fontFamily: MONO,
    marginBottom: 6,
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

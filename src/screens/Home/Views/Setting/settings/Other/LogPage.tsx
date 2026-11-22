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
import Switch from '@/components/common/CheckBox/Switch'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { clipboardWriteText, createStyle, requestStoragePermission, checkStoragePermissions, toast } from '@/utils/tools'
import { openFolder } from '@/utils/nativeModules/utils'
import { showMiniSheet } from '@/core/miniSheet'
import {
  clearLogs,
  exportLogs,
  formatTime,
  getExportDir,
  getLastExportLabel,
  getLogEntries,
  isLogEnabled,
  setLogEnabled,
  LOG_CATEGORIES,
  LOG_CATEGORY_LABELS,
  type LogCategory,
  type LogEntry,
} from '@/utils/log'

const MONO = 'monospace'

const FILTERS: { id: 'all' | LogCategory, label: string }[] = [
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

  const [entries, setEntries] = useState<LogEntry[]>([])
  const [enabled, setEnabled] = useState(isLogEnabled())
  const [filter, setFilter] = useState<FilterId>('all')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [lastExport, setLastExport] = useState(getLastExportLabel())
  const [exportDir, setExportDir] = useState(getExportDir())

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
    const result = {} as Record<LogCategory, number>
    LOG_CATEGORIES.forEach(cat => { result[cat] = 0 })
    entries.forEach(item => {
      if (result[item.cat] == null) result[item.cat] = 0
      result[item.cat] += 1
    })
    return result
  }, [entries])

  const handleToggle = useCallback((next: boolean) => {
    setEnabled(next)
    void setLogEnabled(next).then(() => {
      toast(next ? '开始记录运行日志' : '已暂停记录')
    })
  }, [])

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
      const granted = await checkStoragePermissions() || await requestStoragePermission()
      if (!granted) { toast('没有存储权限，无法写入下载文件夹'); return }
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

  const handleClear = useCallback(() => {
    void clearLogs().then(() => {
      toast('日志已清空')
      setEntries([])
      setExpanded({})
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
          <Text size={12} color={c.label2} style={styles.heroDesc}>音源 / 异常 / 流畅度，只保存在本机</Text>
        </View>
        <View style={[styles.heroTile, { backgroundColor: '#5A84E7' }]}>
          <Icon name="list-order" size={18} color="#fff" />
        </View>
      </View>

      {/* 状态 + 唯一开关 */}
      <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <View style={styles.statusRow}>
          <View style={styles.statusText}>
            <View style={styles.statusTitleLine}>
              <View style={[styles.statusDot, { backgroundColor: enabled ? '#3FBF7F' : c.label3 }]} />
              <Text size={14.5} color={c.label} style={styles.statusTitle}>
                {enabled ? '正在记录运行日志' : '已暂停记录'}
              </Text>
            </View>
            <Text size={11} color={c.label2} style={styles.statusDesc}>
              {`共 ${entries.length} 条 · 异常 ${counts.bug} · 播放 ${counts.player} · 音源 ${counts.source} · 网络 ${counts.network} · 界面 ${counts.ui}`}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => { handleToggle(!enabled) }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Switch
              checked={enabled}
              size={0.92}
              tintColors={{ true: c.accent, false: c.switchOff }}
            />
          </TouchableOpacity>
        </View>
        <View style={[styles.hairline, { backgroundColor: c.separator }]} />
        <Text size={10.5} color={c.label3} style={styles.statusNote}>
          按应用 / 播放 / 音源 / 网络 / 歌词 / 界面 / 存储 / 下载 / 设置 / 异常 / 流畅度分维度记录，出错时按对应分类筛出来反馈即可
        </Text>
      </View>

      {/* 操作区 */}
      <View style={styles.actions}>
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
                      {enabled ? '还没有记录，正常使用一会儿再来看' : '记录已暂停，打开上面的开关开始记录'}
                    </Text>
                  </>
                )}
          </View>
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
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
        <Icon name="back-2" size={15} color={c.accentText} />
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
    paddingBottom: 40,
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
    gap: 8,
    marginTop: 12,
  },
  action: {
    flex: 1,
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

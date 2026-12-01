import { memo, useCallback, useMemo, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { useUserApiList } from '@/store/userApi'
import { setApiSource } from '@/core/apiSource'
import {
  PLATFORMS,
  gradeScore,
  probeAllPlatforms,
  scoreGrade,
  type PlatformProbeResult,
} from '@/core/platformProbe'
import { createStyle, toast } from '@/utils/tools'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'

/**
 * 音源可用性检测（三级页面）
 *
 * 按「单源 × 平台」给出可执行结论，而不是一个笼统的"不可用"：
 *  - 每个平台以真实链路测两步：搜索耗时、取链接耗时，并给出取样歌曲；
 *  - 三态结论：可用 / 仅可搜索 / 不可用（附具体原因，如 HTTP 500、未覆盖、超时）；
 *  - 顶部聚合出「质量评分」，展开可看逐平台得分；
 *  - 另一个标签页是音源脚本排行榜，可直接切换当前音源。
 */

type ResultMap = Partial<Record<string, PlatformProbeResult>>

const TAB_CHECK = 'check'
const TAB_RANK = 'rank'
type TabId = typeof TAB_CHECK | typeof TAB_RANK

const STATUS_TEXT: Record<string, { label: string, color: string }> = {
  ok: { label: '可用', color: '#2E9E6B' },
  'search-only': { label: '仅可搜索', color: '#D98B2B' },
  fail: { label: '不可用', color: '#D9483F' },
}

const dotColor = (result?: PlatformProbeResult) => {
  if (!result) return null
  return STATUS_TEXT[result.status]?.color ?? null
}

/** 一行平台明细的第二行：搜索/取链接耗时 + 取样歌曲或失败原因 */
const buildDetail = (result: PlatformProbeResult): string => {
  const parts: string[] = []
  if (result.searchMs != null) parts.push(`搜索 ${result.searchMs}ms`)
  if (result.urlMs != null) parts.push(`取链接 ${result.urlMs}ms`)
  if (result.status === 'ok' && result.sample) parts.push(result.sample)
  else if (result.message) parts.push(result.message)
  return parts.join(' · ')
}

const Chevron = ({ open, color }: { open: boolean, color: string }) => (
  <Icon
    name="chevron-left"
    size={11}
    color={color}
    style={{ transform: [{ rotate: open ? '90deg' : '-90deg' }] }}
  />
)

const PlatformRow = memo(({ id, name, result, checking, coverage }: {
  id: string
  name: string
  result?: PlatformProbeResult
  checking: boolean
  coverage: string[]
}) => {
  const c = useParallaxColors()
  const status = result ? STATUS_TEXT[result.status] : null
  const dot = dotColor(result)
  const coverText = coverage.length ? coverage.join(' · ') : '暂无音源覆盖'

  return (
    <View style={styles.platformRow}>
      <View style={styles.platformDotWrap}>
        {checking
          ? <ActivityIndicator size={11} color={c.accent} />
          : dot
            ? <View style={[styles.platformDot, { backgroundColor: dot }]} />
            : <View style={[styles.platformDot, { backgroundColor: c.separatorStrong }]} />}
      </View>
      <View style={styles.platformMain}>
        <View style={styles.platformNameRow}>
          <Text size={14.5} color={c.label} style={styles.platformName}>{name}</Text>
          <Text size={10} color={coverage.length ? c.label3 : c.label3} style={styles.platformCoverCount}>
            {coverage.length ? `${coverage.length} 个音源` : '未覆盖'}
          </Text>
        </View>
        <Text size={11} color={c.label3} style={styles.platformDetail} numberOfLines={2}>
          {checking ? '正在检测…' : result ? buildDetail(result) : '未检测'}
        </Text>
        <Text size={10} color={c.label3} style={styles.platformCover} numberOfLines={2}>
          {coverText}
        </Text>
      </View>
      <Text size={12} color={status?.color ?? c.label3} style={styles.platformStatus}>
        {status?.label ?? ''}
      </Text>
    </View>
  )
})

const CurrentSourceCard = memo(({ name, stateText, stateColor, onPress }: {
  name: string
  stateText: string
  stateColor: string
  onPress: () => void
}) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      style={[styles.sourceCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
      activeOpacity={0.7}
      onPress={onPress}
    >
      <View style={styles.sourceCardTop}>
        <Text size={11.5} color={c.label3}>当前音源</Text>
      </View>
      <View style={styles.sourceCardMain}>
        <Text size={19} color={c.label} style={styles.sourceName} numberOfLines={1}>{name}</Text>
        <View style={styles.sourceState}>
          <View style={[styles.sourceStateDot, { backgroundColor: stateColor }]} />
          <Text size={12} color={stateColor} style={styles.sourceStateText}>{stateText}</Text>
          <Icon name="chevron-right" size={12} color={c.label3} />
        </View>
      </View>
      <Text size={11} color={c.label3} style={styles.sourceHint}>点击切换音源，切换后会自动重新检测</Text>
    </TouchableOpacity>
  )
})

export default memo(({ onBack }: { onBack: () => void }) => {
  const c = useParallaxColors()
  const bottomScrollPadding = useBottomScrollPadding()
  const apiSource = useSettingValue('common.apiSource')
  const apiSourceList = useSettingValue('common.apiSourceList')
  const apiList = useUserApiList()

  const [tab, setTab] = useState<TabId>(TAB_CHECK)
  const [results, setResults] = useState<ResultMap>({})
  const [running, setRunning] = useState(false)
  const [checkingId, setCheckingId] = useState('')
  const [scoreOpen, setScoreOpen] = useState(false)
  const [platformOpen, setPlatformOpen] = useState(true)

  const enabledIds = useMemo(
    () => Array.isArray(apiSourceList) ? apiSourceList : [],
    [apiSourceList],
  )

  /** 每个平台被哪些已启用音源脚本覆盖，以及这些脚本能给出的音质档位（与「平台覆盖概览」合并） */
  const coverage = useMemo(() => {
    const map = {} as Record<string, string[]>
    for (const p of PLATFORMS) map[p.id] = []
    for (const api of apiList) {
      if (!enabledIds.includes(api.id) || !api.sources) continue
      for (const p of PLATFORMS) {
        const info = (api.sources as any)?.[p.id]
        if (!info) continue
        const qualitys = Array.isArray(info.qualitys) ? info.qualitys.map(String) : []
        map[p.id].push(`${api.name}${qualitys.length ? ` (${qualitys.join('/')})` : ''}`)
      }
    }
    return map
  }, [apiList, enabledIds])

  const currentName = useMemo(() => {
    if (!apiSource) return '未选择音源'
    const hit = apiList.find(api => api.id === apiSource)
    return hit?.name ?? (apiSource === 'builtin' ? '内置音源' : apiSource)
  }, [apiList, apiSource])

  const score = useMemo(() => gradeScore(results), [results])
  const grade = useMemo(() => scoreGrade(score), [score])
  const checkedCount = useMemo(() => Object.keys(results).length, [results])
  const okCount = useMemo(
    () => PLATFORMS.filter(p => results[p.id]?.status === 'ok').length,
    [results],
  )

  const stateText = running
    ? '检测中'
    : checkedCount
      ? (okCount ? '运行正常' : '不可用')
      : '未检测'
  const stateColor = running
    ? c.accent
    : checkedCount
      ? (okCount ? '#2E9E6B' : '#D9483F')
      : c.label3

  const runCheck = useCallback(async(clearFirst = true) => {
    setRunning(true)
    setCheckingId('')
    if (clearFirst) setResults({})
    try {
      await probeAllPlatforms((id, result) => {
        setResults(prev => ({ ...prev, [id]: result }))
        setCheckingId(id)
      })
    } catch (err: any) {
      toast(`检测失败：${err?.message ?? err}`)
    } finally {
      setCheckingId('')
      setRunning(false)
    }
  }, [])

  /** 音源脚本排行榜：按「声明覆盖的平台数 + 音质档位数」评估，够用且可解释 */
  const rankList = useMemo(() => {
    return apiList.map(api => {
      // 有的脚本不声明 sources（或字段名不同），做兜底：从 sources 里数平台和音质档位，
      // 取不到就不算分，避免它们因为拿不到数据而被排到最底、看起来像「挂了」。
      const sourceMap = (api.sources ?? {}) as Record<string, any>
      const platforms = Object.keys(sourceMap)
      let qualityCount = 0
      for (const p of platforms) {
        const qualitys = sourceMap[p]?.qualitys
        if (Array.isArray(qualitys)) qualityCount += qualitys.length
      }
      const isCurrent = api.id === apiSource
      const enabled = enabledIds.includes(api.id)
      // 排行榜只反映脚本「声明」的覆盖面，不因「当前正在用」额外加分，避免当前音源霸榜。
      const score = Math.min(100, platforms.length * 14 + qualityCount * 2)
      return {
        api,
        platformCount: platforms.length,
        qualityCount,
        isCurrent,
        enabled,
        score,
      }
    }).sort((a, b) => b.score - a.score || a.api.name.localeCompare(b.api.name))
  }, [apiList, apiSource, enabledIds])

  const handleSwitchSource = useCallback((id: string) => {
    if (id === apiSource) {
      setTab(TAB_CHECK)
      return
    }
    try {
      setApiSource(id)
      setTab(TAB_CHECK)
      setResults({})
      toast('已切换音源，开始重新检测')
      setTimeout(() => { void runCheck() }, 600)
    } catch (err: any) {
      toast(`切换失败：${err?.message ?? err}`)
    }
  }, [apiSource, runCheck])

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottomScrollPadding }]}
        showsVerticalScrollIndicator={false}
        onScroll={e => { reportScroll(e.nativeEvent.contentOffset.y) }}
        scrollEventThrottle={32}
      >
        {/* 顶部：返回 + 居中标题 */}
        <View style={styles.navRow}>
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
            activeOpacity={0.6}
            onPress={onBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="返回"
          >
            <Icon name="chevron-left-2" size={14} color={c.accentText} />
          </TouchableOpacity>
          <Text size={12.5} color={c.label2} style={styles.navTitle}>音源可用性检测</Text>
          <View style={styles.navPlaceholder} />
        </View>

        <Text size={27} color={c.label} style={styles.title}>音源可用性检测</Text>
        <Text size={12.5} color={c.label2} style={styles.subtitle}>逐个平台测一遍</Text>

        {/* 分段控件 */}
        <View style={[styles.segment, { backgroundColor: c.fill }]}>
          {([
            { id: TAB_RANK, label: '音源排行榜' },
            { id: TAB_CHECK, label: '单源检测' },
          ] as const).map(item => {
            const active = tab === item.id
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.segmentItem, active ? { backgroundColor: c.glassStrong } : null]}
                activeOpacity={0.7}
                onPress={() => { setTab(item.id) }}
              >
                <Text
                  size={13.5}
                  color={active ? c.accentText : c.label2}
                  style={active ? styles.segmentActiveText : undefined}
                >{item.label}</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {tab === TAB_CHECK
          ? (
              <>
                <CurrentSourceCard
                  name={currentName}
                  stateText={stateText}
                  stateColor={stateColor}
                  onPress={() => { setTab(TAB_RANK) }}
                />

                <TouchableOpacity
                  style={[styles.checkBtn, { backgroundColor: running ? c.accentSoft : c.accent }]}
                  activeOpacity={0.85}
                  disabled={running}
                  onPress={() => { void runCheck() }}
                >
                  {running
                    ? <ActivityIndicator size="small" color={c.accentText} />
                    : <Icon name="search-2" size={15} color="#fff" />}
                  <Text size={15.5} color={running ? c.accentText : '#fff'} style={styles.checkBtnText}>
                    {running ? '检测中…' : '检测当前音源'}
                  </Text>
                </TouchableOpacity>

                {/* 质量评分 */}
                <TouchableOpacity
                  style={[styles.scoreCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
                  activeOpacity={0.7}
                  onPress={() => { setScoreOpen(open => !open) }}
                >
                  <View style={styles.scoreHead}>
                    <Text size={14} color={c.label} style={styles.scoreTitle}>质量评分</Text>
                    <View style={styles.scoreHeadRight}>
                      {checkedCount
                        ? (
                            <Text size={17} color={grade.color} style={styles.scoreValue}>{score}</Text>
                          )
                        : <Text size={12} color={c.label3}>未检测</Text>}
                      <Chevron open={scoreOpen} color={c.label3} />
                    </View>
                  </View>

                  {scoreOpen && checkedCount
                    ? (
                        <View style={styles.scoreBody}>
                          <View style={styles.scoreGradeRow}>
                            <Text size={11.5} color={c.label3}>综合评级</Text>
                            <Text size={12.5} color={grade.color} style={styles.scoreGrade}>{grade.label}</Text>
                          </View>
                          {PLATFORMS.map(p => {
                            const result = results[p.id]
                            const itemScore = result?.score ?? 0
                            return (
                              <View key={p.id} style={styles.scoreBarRow}>
                                <Text size={11.5} color={c.label2} style={styles.scoreBarName}>{p.short}</Text>
                                <View style={[styles.scoreBarTrack, { backgroundColor: c.fill }]}>
                                  <View
                                    style={[
                                      styles.scoreBarFill,
                                      {
                                        width: `${Math.max(3, itemScore)}%`,
                                        backgroundColor: scoreGrade(itemScore).color,
                                      },
                                    ]}
                                  />
                                </View>
                                <Text size={11} color={c.label3} style={styles.scoreBarValue}>
                                  {result ? itemScore : '—'}
                                </Text>
                              </View>
                            )
                          })}
                          <Text size={10.5} color={c.label3} style={styles.scoreNote}>
                            评分 = 搜索耗时 + 取链接耗时的综合表现；仅可搜索的平台按半可用计分。
                          </Text>
                        </View>
                      )
                    : null}
                </TouchableOpacity>

                {/* 各平台 */}
                <View style={[styles.platformCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                  <TouchableOpacity
                    style={styles.platformHead}
                    activeOpacity={0.7}
                    onPress={() => { setPlatformOpen(open => !open) }}
                  >
                    <Text size={14} color={c.label} style={styles.scoreTitle}>各平台 · 覆盖与检测</Text>
                    <View style={styles.scoreHeadRight}>
                      <Text size={12} color={c.label3}>{`${okCount}/${PLATFORMS.length}`}</Text>
                      <Chevron open={platformOpen} color={c.label3} />
                    </View>
                  </TouchableOpacity>
                  {platformOpen
                    ? (
                        <View>
                          {PLATFORMS.map((p, index) => (
                            <View key={p.id}>
                              {index > 0 ? <View style={[styles.divider, { backgroundColor: c.separator }]} /> : null}
                              <PlatformRow
                                id={p.id}
                                name={p.name}
                                result={results[p.id]}
                                checking={running && checkingId === p.id}
                                coverage={coverage[p.id] ?? []}
                              />
                            </View>
                          ))}
                        </View>
                      )
                    : null}
                </View>

                <Text size={10.5} color={c.label3} style={styles.footnote}>
                  每个平台显示「哪些音源覆盖 + 能给的音质档位」，并逐平台实测：先搜索一首样本来测「搜索」耗时，再用当前音源取播放地址测「取链接」耗时。
                  「仅可搜索」表示能搜到歌但取不到播放地址（音源未覆盖该平台、接口报错或无版权）。
                </Text>
              </>
            )
          : (
              <>
                <Text size={11.5} color={c.label3} style={styles.rankHint}>
                  按音源脚本声明的平台覆盖与音质档位排序；点一下即可切换为当前音源并重新检测。
                </Text>
                {rankList.length
                  ? rankList.map((item, index) => {
                    const tagColor = item.isCurrent ? c.accent : c.label3
                    return (
                        <TouchableOpacity
                          key={item.api.id}
                          style={[
                            styles.rankCard,
                            {
                              backgroundColor: item.isCurrent ? c.accentSoft : c.glassCard,
                              borderColor: item.isCurrent ? c.accent : c.glassBorderSoft,
                            },
                          ]}
                          activeOpacity={0.75}
                          onPress={() => { handleSwitchSource(item.api.id) }}
                        >
                          <Text size={13} color={tagColor} style={styles.rankIndex}>{index + 1}</Text>
                          <View style={styles.rankMain}>
                            <View style={styles.rankNameRow}>
                              <Text size={14.5} color={c.label} style={styles.rankName} numberOfLines={1}>
                                {item.api.name}
                              </Text>
                              {item.isCurrent
                                ? (
                                    <View style={[styles.rankTag, { backgroundColor: c.accentSoft }]}>
                                      <Text size={9} color={c.accentText} style={styles.rankTagText}>当前</Text>
                                    </View>
                                  )
                                : null}
                              {!item.enabled && !item.isCurrent
                                ? (
                                    <View style={[styles.rankTag, { backgroundColor: c.fill }]}>
                                      <Text size={9} color={c.label3} style={styles.rankTagText}>未启用</Text>
                                    </View>
                                  )
                                : null}
                            </View>
                            <Text size={10.5} color={c.label3} style={styles.rankMeta}>
                              {`支持 ${item.platformCount} 个平台 · ${item.qualityCount} 档音质`}
                            </Text>
                          </View>
                          <Text size={15} color={tagColor} style={styles.rankScore}>{item.score}</Text>
                        </TouchableOpacity>
                    )
                  })
                  : (
                      <View style={[styles.emptyCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                        <Text size={12.5} color={c.label3}>还没有导入任何音源脚本</Text>
                      </View>
                    )}
                <Text size={10.5} color={c.label3} style={styles.footnote}>
                  排行榜的分数来自脚本声明的平台与音质覆盖（不含网络实测），用来快速判断哪个音源覆盖面更广；
                  真实可用性请看「单源检测」里的逐平台结果。
                </Text>
              </>
            )}
      </ScrollView>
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
    paddingTop: 10,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    marginBottom: 6,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    flex: 1,
    textAlign: 'center',
  },
  navPlaceholder: {
    width: 36,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.3,
    marginTop: 6,
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 16,
  },
  segment: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  segmentItem: {
    flex: 1,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActiveText: {
    fontWeight: '700',
  },
  sourceCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 14,
  },
  sourceCardTop: {
    marginBottom: 6,
  },
  sourceCardMain: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sourceName: {
    flex: 1,
    fontWeight: '800',
    marginRight: 10,
  },
  sourceState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sourceStateDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  sourceStateText: {
    fontWeight: '600',
  },
  sourceHint: {
    marginTop: 8,
  },
  checkBtn: {
    height: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  checkBtnText: {
    fontWeight: '700',
  },
  scoreCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
  },
  scoreHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scoreHeadRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  scoreTitle: {
    fontWeight: '700',
  },
  scoreValue: {
    fontWeight: '800',
  },
  scoreBody: {
    marginTop: 10,
  },
  scoreGradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  scoreGrade: {
    fontWeight: '700',
  },
  scoreBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  scoreBarName: {
    width: 34,
  },
  scoreBarTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  scoreBarFill: {
    height: 6,
    borderRadius: 3,
  },
  scoreBarValue: {
    width: 26,
    textAlign: 'right',
  },
  scoreNote: {
    marginTop: 2,
    lineHeight: 15,
  },
  platformCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  platformHead: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  platformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 10,
  },
  platformDotWrap: {
    width: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platformDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  platformMain: {
    flex: 1,
  },
  platformNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  platformName: {
    fontWeight: '600',
  },
  platformCoverCount: {
    fontWeight: '600',
  },
  platformDetail: {
    lineHeight: 15,
    marginTop: 3,
  },
  platformCover: {
    lineHeight: 14,
    marginTop: 3,
  },
  platformStatus: {
    fontWeight: '600',
  },
  rankHint: {
    marginBottom: 12,
    lineHeight: 16,
  },
  rankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 9,
    gap: 12,
  },
  rankIndex: {
    width: 16,
    fontWeight: '800',
  },
  rankMain: {
    flex: 1,
  },
  rankNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  rankName: {
    fontWeight: '700',
    maxWidth: '72%',
  },
  rankTag: {
    paddingHorizontal: 6,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankTagText: {
    fontWeight: '700',
  },
  rankMeta: {
    lineHeight: 14,
  },
  rankScore: {
    fontWeight: '800',
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 26,
    alignItems: 'center',
  },
  footnote: {
    marginTop: 12,
    lineHeight: 16,
  },
})

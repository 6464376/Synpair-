import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native'

import Section from '../../components/Section'
import { Block, Chips, Note, SoftButton } from '../../components/Controls'
import Text from '@/components/common/Text'
import Switch from '@/components/common/CheckBox/Switch'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle, toast } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import { useUserApiList } from '@/store/userApi'
import { updateSetting } from '@/core/common'
import { setApiSource, switchApiSource } from '@/core/apiSource'
import { installBuiltinSources, isBuiltinSource } from '@/core/builtinSource'
import { checkUserApiUpdate } from '@/core/userApi'
import { getData, saveData } from '@/plugins/storage'
import {
  PLATFORMS,
  probeBySource,
  scoreGrade,
  type SourceProbeResult,
} from '@/core/platformProbe'
import UserApiEditModal, { type UserApiEditModalType } from './UserApiEditModal'

type SourceProbeResultMap = Record<string, SourceProbeResult>

interface ProbeCache {
  results: SourceProbeResultMap
  checkedAt: Record<string, number>
}

const PROBE_CACHE_KEY = 'synpair_source_probe_cache'
/** 缓存超过这个时间就自动重新实测一次 */
const PROBE_FRESH_MS = 12 * 60 * 60 * 1000

const formatTime = (ts?: number): string => {
  if (!ts) return ''
  const d = new Date(ts)
  const now = new Date()
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  if (d.toDateString() === now.toDateString()) return `今天 ${hm}`
  return `${d.getMonth() + 1}/${d.getDate()} ${hm}`
}

/** 音源脚本 sources 字段里声明的平台 id → 简称 */
const PLATFORM_LABEL: Record<string, string> = {
  kw: '酷我',
  kg: '酷狗',
  tx: 'QQ',
  wy: '网易',
  mg: '咪咕',
  bd: '百度',
  xm: '小蜜',
  local: '本地',
}

const QUALITY_OPTIONS = [
  { value: '128k', label: '标准 128k' },
  { value: '320k', label: '高品质 320k' },
  { value: 'flac', label: '无损 FLAC' },
  { value: 'flac24bit', label: 'Hi-Res' },
]

/** 检测结果：显示「可用平台数 + 综合评分」，一眼看出这个脚本能不能真正搜到歌、取到流 */
const StatusText = memo(({ probeResult, checking }: { probeResult?: SourceProbeResult, checking?: boolean }) => {
  const c = useParallaxColors()

  if (checking) return <ActivityIndicator size={10} color={c.accent} style={styles.statusSpin} />
  if (!probeResult) return <Text size={10.5} color={c.label3}>未检测</Text>
  const grade = scoreGrade(probeResult.score)
  return <Text size={10.5} color={grade.color} style={styles.statusText}>{`${probeResult.okCount}/${PLATFORMS.length} 可用 · ${probeResult.score} 分`}</Text>
})

const PROBE_STATUS_TEXT: Record<string, { label: string, color: string }> = {
  ok: { label: '可用', color: '#2E9E6B' },
  'search-only': { label: '仅可搜索', color: '#D98B2B' },
  fail: { label: '不可用', color: '#D9483F' },
}

/** 单脚本实测行：脚本名 + 综合评分 + 各平台状态点（绿=可用 / 橙=仅搜索 / 红=不可用 / 灰=未覆盖） */
const SourceProbeRow = memo(({ item, result, checking, isPrimary }: {
  item: LX.UserApi.UserApiInfo
  result?: SourceProbeResult
  checking: boolean
  isPrimary: boolean
}) => {
  const c = useParallaxColors()
  const grade = result ? scoreGrade(result.score) : null

  // 该脚本声明覆盖的平台集合（用于区分「未覆盖」和「不可用」）
  const declaredSet = useMemo(() => {
    const set = new Set<string>()
    const sources = item.sources ?? {}
    for (const p of PLATFORMS) {
      if ((sources as any)?.[p.id]) set.add(p.id)
    }
    return set
  }, [item.sources])

  return (
    <View style={styles.sourceProbeRow}>
      <View style={styles.sourceProbeTop}>
        <View style={styles.sourceProbeNameRow}>
          <Text size={13.5} color={c.label} style={styles.platformName} numberOfLines={1}>{item.name}</Text>
          {isPrimary
            ? (
                <View style={[styles.tag, { backgroundColor: c.accentSoft }]}>
                  <Text size={9} color={c.accentText} style={styles.tagText}>默认</Text>
                </View>
              )
            : null}
        </View>
        <View style={styles.platformRight}>
          {checking
            ? <ActivityIndicator size={11} color={c.accent} />
            : result
              ? (
                  <>
                    <Text size={13} color={grade?.color ?? c.label3} style={styles.platformStatus}>
                      {`${result.okCount}/${PLATFORMS.length} 可用`}
                    </Text>
                    <Text size={10.5} color={grade?.color ?? c.label3} style={styles.platformScoreText}>
                      {result.score} 分 · {grade?.label ?? ''}
                    </Text>
                  </>
                )
              : <Text size={11} color={c.label3}>未检测</Text>}
        </View>
      </View>
      {/* 各平台状态点 + 简称 */}
      <View style={styles.sourceProbeDots}>
        {PLATFORMS.map(p => {
          const pr = result?.platforms?.[p.id]
          const color = checking
            ? c.separatorStrong
            : pr
              ? PROBE_STATUS_TEXT[pr.status]?.color
              : (declaredSet.has(p.id) ? c.separatorStrong : c.separator)
          return (
            <View key={p.id} style={styles.sourceProbeDotCell}>
              <View style={[styles.platformDot, { backgroundColor: color }]} />
              <Text size={9.5} color={c.label3}>{p.short}</Text>
            </View>
          )
        })}
      </View>
    </View>
  )
})

const SourceRow = memo(({ item, enabled, isPrimary, probeResult, checking, updating, onToggle, onMakePrimary, onCheck, onCheckUpdate }: {
  item: LX.UserApi.UserApiInfo
  enabled: boolean
  isPrimary: boolean
  probeResult?: SourceProbeResult
  checking: boolean
  updating: boolean
  onToggle: (id: string, enabled: boolean) => void
  onMakePrimary: (id: string) => void
  onCheck: (id: string) => void
  onCheckUpdate: (item: LX.UserApi.UserApiInfo) => void
}) => {
  const theme = useTheme()
  const c = useParallaxColors()

  const handleToggle = useCallback(() => {
    onToggle(item.id, !enabled)
  }, [item.id, enabled, onToggle])
  const handlePrimary = useCallback(() => {
    onMakePrimary(item.id)
  }, [item.id, onMakePrimary])
  const handleCheck = useCallback(() => {
    onCheck(item.id)
  }, [item.id, onCheck])
  const handleCheckUpdate = useCallback(() => {
    onCheckUpdate(item)
  }, [item, onCheckUpdate])

  const versionText = item.version ? (/^\d/.test(item.version) ? `v${item.version}` : item.version) : ''
  const initial = (item.name || '?').trim().slice(0, 1).toUpperCase()
  const platformText = Object.keys(item.sources ?? {}).map(id => PLATFORM_LABEL[id] ?? id).join(' / ')
  const builtin = isBuiltinSource(item)

  // 内置/带更新地址的音源：展示最近一次更新检查结果，并提供手动检查入口
  let updateText = '自动更新已开启 · 尚未检查'
  let updateColor = c.label3
  if (item.lastUpdateCheckAt) {
    const at = formatTime(item.lastUpdateCheckAt)
    if (item.lastUpdateStatus === 'updated') {
      updateText = `已更新到 ${item.lastUpdateMessage || '新版本'} · ${at}`
      updateColor = '#2E9E6B'
    } else if (item.lastUpdateStatus === 'latest') {
      updateText = `已是最新${item.lastUpdateMessage ? ` ${item.lastUpdateMessage}` : ''} · ${at}`
    } else if (item.lastUpdateStatus === 'failed') {
      updateText = `更新检查失败${item.lastUpdateMessage ? `：${item.lastUpdateMessage}` : ''} · ${at}`
      updateColor = '#D9483F'
    }
  }

  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={styles.rowMain}
        activeOpacity={0.6}
        onPress={enabled ? handlePrimary : undefined}
        disabled={!enabled}
      >
        <View style={[styles.avatar, { backgroundColor: isPrimary ? c.accentSoft : c.fill }]}>
          <Text size={13} color={isPrimary ? c.accentText : c.label2} style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={styles.info}>
          <View style={styles.nameLine}>
            <Text size={14.5} color={c.label} style={styles.name} numberOfLines={1}>{item.name}</Text>
            {builtin
              ? (
                  <View style={[styles.tag, { backgroundColor: c.fill }]}>
                    <Text size={9} color={c.label2} style={styles.tagText}>内置</Text>
                  </View>
                )
              : null}
            {isPrimary && enabled
              ? (
                  <View style={[styles.tag, { backgroundColor: c.accentSoft }]}>
                    <Text size={9} color={c.accentText} style={styles.tagText}>默认</Text>
                  </View>
                )
              : null}
          </View>
          <View style={styles.metaLine}>
            <StatusText probeResult={probeResult} checking={checking} />
            {versionText ? <Text size={10.5} color={c.label3}>{versionText}</Text> : null}
            {item.author ? <Text size={10.5} color={c.label3} numberOfLines={1}>{item.author}</Text> : null}
          </View>
          {platformText
            ? <Text size={10.5} color={c.label3} numberOfLines={1} style={styles.sourceLine}>{`支持平台 ${platformText}`}</Text>
            : null}
          {item.updateUrl
            ? (
                <View style={styles.updateLine}>
                  <Text size={10} color={updateColor} numberOfLines={1} style={styles.updateText}>{updateText}</Text>
                  <TouchableOpacity
                    style={styles.updateBtn}
                    activeOpacity={0.6}
                    disabled={updating}
                    onPress={handleCheckUpdate}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={`检查 ${item.name} 更新`}
                  >
                    {updating
                      ? <ActivityIndicator size={9} color={c.accent} />
                      : <Text size={10} color={c.accent}>检查更新</Text>}
                  </TouchableOpacity>
                </View>
              )
            : null}
        </View>
      </TouchableOpacity>

      {/* 单个音源检测：不必等「检测全部」跑完一整轮 */}
      <TouchableOpacity
        style={[styles.checkBtn, { backgroundColor: c.fill }]}
        activeOpacity={0.6}
        onPress={handleCheck}
        disabled={checking}
        hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={`检测 ${item.name}`}
      >
        {checking
          ? <ActivityIndicator size={10} color={c.accent} />
          : <Icon name="available_updates" size={12} color={c.label2} />}
      </TouchableOpacity>

      {/* 开关本身就是点击区：外面不再叠透明命中层，避免两层手势互相吞掉 */}
      <TouchableOpacity
        style={styles.switchBtn}
        activeOpacity={0.6}
        onPress={handleToggle}
        hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
        accessibilityRole="switch"
        accessibilityState={{ checked: enabled }}
        accessibilityLabel={`${item.name} 启用`}
      >
        <Switch
          checked={enabled}
          size={0.84}
          tintColors={{ true: theme['c-primary'], false: c.switchOff }}
        />
      </TouchableOpacity>
    </View>
  )
})

export default memo(() => {
  const list = useUserApiList()
  const apiSource = useSettingValue('common.apiSource')
  const apiSourceList = useSettingValue('common.apiSourceList')
  const playQuality = useSettingValue('player.playQuality')
  const c = useParallaxColors()

  const [probeCache, setProbeCache] = useState<ProbeCache>({ results: {}, checkedAt: {} })
  const [probeCacheLoaded, setProbeCacheLoaded] = useState(false)
  const [sourceProbeChecking, setSourceProbeChecking] = useState(false)
  const [sourceProbeCheckingId, setSourceProbeCheckingId] = useState('')
  const [sourceProbeOpen, setSourceProbeOpen] = useState(false)
  const [updatingUpdateId, setUpdatingUpdateId] = useState('')
  const autoProbedRef = useRef(false)
  const modalRef = useRef<UserApiEditModalType>(null)

  const handleOpenManager = useCallback(() => {
    modalRef.current?.show()
  }, [])

  const enabledList = useMemo(() => Array.isArray(apiSourceList) ? apiSourceList : [], [apiSourceList])

  // 启用的排前面并按启用顺序，未启用的排后面
  const ordered = useMemo(() => {
    const picked = enabledList
      .map(id => list.find(item => item.id === id))
      .filter((item): item is LX.UserApi.UserApiInfo => !!item)
    const rest = list.filter(item => !enabledList.includes(item.id))
    return [...picked, ...rest]
  }, [list, enabledList])

  const primaryName = useMemo(() => {
    return ordered.find(item => item.id === apiSource)?.name ?? ''
  }, [ordered, apiSource])

  // 打开面板时尝试补装内置音源（首次安装失败后，这里可自动重试）
  useEffect(() => {
    void installBuiltinSources()
  }, [])

  // 读取上次实测缓存，进入面板立刻能看到上次的可用性结果
  useEffect(() => {
    let cancelled = false
    getData<ProbeCache>(PROBE_CACHE_KEY).then(data => {
      if (cancelled) return
      if (data && data.results && typeof data.results === 'object') {
        setProbeCache({ results: data.results, checkedAt: data.checkedAt ?? {} })
      }
    }).catch(() => {}).finally(() => {
      if (!cancelled) setProbeCacheLoaded(true)
    })
    return () => { cancelled = true }
  }, [])

  // 兼容旧配置 + 清理已被删除的源。
  // 注意：这里绝对不能「发现启用列表为空就回填」，否则用户关掉最后一个开关会被立刻弹回去，
  // 表现就是“开关点了没反应”。
  useEffect(() => {
    if (!list.length) return

    const valid = enabledList.filter(id => list.some(item => item.id === id))
    if (valid.length !== enabledList.length) {
      updateSetting({ 'common.apiSourceList': valid })
      return
    }

    if (!apiSource && !valid.length) {
      // 刚导入脚本、还没选过音源：自动启用第一个，避免「看着有源却不生效」
      const first = list[0].id
      updateSetting({ 'common.apiSourceList': [first] })
      setApiSource(first)
    }
  }, [apiSource, enabledList, list])

  const handleToggle = useCallback((id: string, enabled: boolean) => {
    const next = enabled
      ? [...enabledList, id]
      : enabledList.filter(item => item !== id)
    updateSetting({ 'common.apiSourceList': next })

    if (enabled) {
      // 默认源当前未启用（例如刚把全部关掉）时，新启用的源直接接管默认
      if (!apiSource || !next.includes(apiSource)) setApiSource(id)
    } else if (apiSource === id) {
      const fallback = next[0]
      if (fallback) setApiSource(fallback)
    }
  }, [enabledList, apiSource])

  const handleMakePrimary = useCallback((id: string) => {
    if (apiSource === id) return
    updateSetting({ 'common.apiSourceList': [id, ...enabledList.filter(item => item !== id)] })
    setApiSource(id)
    toast('已切换为默认音源')
  }, [apiSource, enabledList])

  const persistProbeResult = useCallback((result: SourceProbeResult) => {
    setProbeCache(prev => {
      const next: ProbeCache = {
        results: { ...prev.results, [result.id]: result },
        checkedAt: { ...prev.checkedAt, [result.id]: Date.now() },
      }
      void saveData(PROBE_CACHE_KEY, next).catch(() => {})
      return next
    })
  }, [])

  /** 按音源脚本分别实测：逐个切换脚本，走「搜索 + 取流」链路测各平台实际效果 */
  const handleProbeSources = useCallback(async() => {
    if (sourceProbeChecking) return
    // 只检测启用的脚本（用户实际会用到/切换到的）
    const targets = ordered.filter(item => enabledList.includes(item.id))
    if (!targets.length) {
      toast('请先启用至少一个音源脚本')
      return
    }
    setSourceProbeChecking(true)
    setSourceProbeCheckingId('')
    setSourceProbeOpen(true)
    try {
      await probeBySource(
        targets.map(item => item.id),
        async(id) => switchApiSource(id),
        () => { if (apiSource) setApiSource(apiSource) },
        (result) => {
          persistProbeResult(result)
          setSourceProbeCheckingId(result.id)
        },
      )
    } catch (err: any) {
      toast(`音源实测失败：${err?.message ?? err}`)
    } finally {
      setSourceProbeCheckingId('')
      setSourceProbeChecking(false)
    }
  }, [sourceProbeChecking, ordered, enabledList, apiSource, persistProbeResult])

  /** 检测全部：只测启用的脚本，逐个切换走「搜索 + 取流」真实链路 */
  const handleCheckAll = useCallback(async() => {
    if (sourceProbeChecking) return
    if (!ordered.length) {
      toast('还没有导入音源脚本')
      return
    }
    await handleProbeSources()
  }, [sourceProbeChecking, ordered.length, handleProbeSources])

  /** 只检测一个音源：同样走「搜索 + 取流」实测，检测后把当前生效音源装回去 */
  const handleCheckOne = useCallback(async(id: string) => {
    if (sourceProbeChecking) return
    setSourceProbeChecking(true)
    setSourceProbeCheckingId(id)
    setSourceProbeOpen(true)
    try {
      await probeBySource(
        [id],
        async(sid) => switchApiSource(sid),
        () => { if (apiSource) setApiSource(apiSource) },
        (result) => {
          persistProbeResult(result)
        },
      )
    } catch (err: any) {
      toast(`音源实测失败：${err?.message ?? err}`)
    } finally {
      setSourceProbeCheckingId('')
      setSourceProbeChecking(false)
    }
  }, [sourceProbeChecking, apiSource, persistProbeResult])

  /** 手动检查单个音源的更新（内置音源也走这里） */
  const handleCheckUpdate = useCallback((item: LX.UserApi.UserApiInfo) => {
    if (updatingUpdateId) return
    if (!item.updateUrl) {
      toast('这个音源没有更新地址')
      return
    }
    setUpdatingUpdateId(item.id)
    void checkUserApiUpdate(item, { notify: false }).then(result => {
      switch (result.status) {
        case 'updated':
          toast(`「${item.name}」已更新到 ${result.version ?? '新版本'}`)
          break
        case 'latest':
          toast(`「${item.name}」已是最新${result.version ? `（${result.version}）` : ''}`)
          break
        case 'no-url':
          toast('这个音源没有更新地址')
          break
        default:
          toast(`检查失败：${result.message ?? '网络异常'}`, 'long')
      }
    }).finally(() => { setUpdatingUpdateId('') })
  }, [updatingUpdateId])

  // 打开面板后自动做一次可用性实测（有 12 小时内的缓存就直接用缓存）
  useEffect(() => {
    if (!probeCacheLoaded || autoProbedRef.current || sourceProbeChecking) return
    const targets = ordered.filter(item => enabledList.includes(item.id))
    if (!targets.length) return
    const now = Date.now()
    const needsProbe = targets.some(item => {
      const checkedAt = probeCache.checkedAt[item.id] ?? 0
      return !probeCache.results[item.id] || now - checkedAt > PROBE_FRESH_MS
    })
    if (!needsProbe) return
    autoProbedRef.current = true
    const timer = setTimeout(() => { void handleProbeSources() }, 400)
    return () => { clearTimeout(timer) }
  }, [probeCacheLoaded, probeCache, ordered, enabledList, sourceProbeChecking, handleProbeSources])

  /** 已检测脚本数 / 启用脚本数，用于头部进度展示 */
  const sourceProbeCheckedCount = useMemo(
    () => Object.keys(probeCache.results).length,
    [probeCache.results],
  )
  const enabledTargetCount = useMemo(
    () => ordered.filter(item => enabledList.includes(item.id)).length,
    [ordered, enabledList],
  )
  const lastProbeAt = useMemo(() => {
    const targets = ordered.filter(item => enabledList.includes(item.id))
    return Math.max(0, ...targets.map(item => probeCache.checkedAt[item.id] ?? 0))
  }, [ordered, enabledList, probeCache.checkedAt])

  return (
    <>
      <Section title="音源">
        {/* 概要：当前默认源一句话说清，不用在读列表时自己找 */}
        <Block style={styles.summary}>
          <View style={styles.summaryText}>
            <Text size={15} color={c.label} style={styles.summaryName} numberOfLines={1}>
              {primaryName || '未选择音源'}
            </Text>
            <Text size={11} color={c.label2} style={styles.summaryDesc}>
              {enabledList.length
                ? `已启用 ${enabledList.length} 个音源 · 取流失败时按顺序自动切换`
                : '音源已全部关闭，打开任意开关即可启用'}
            </Text>
          </View>
          <View style={[styles.summaryDot, { backgroundColor: enabledList.length ? c.accent : c.label3 }]} />
        </Block>

        {ordered.length
          ? ordered.map(item => (
            <SourceRow
              key={item.id}
              item={item}
              enabled={enabledList.includes(item.id)}
              isPrimary={apiSource === item.id}
              probeResult={probeCache.results[item.id]}
              checking={sourceProbeChecking && sourceProbeCheckingId === item.id}
              updating={updatingUpdateId === item.id}
              onToggle={handleToggle}
              onMakePrimary={handleMakePrimary}
              onCheck={handleCheckOne}
              onCheckUpdate={handleCheckUpdate}
            />
          ))
          : (
            <View style={styles.empty}>
              <Icon name="add-music" size={18} color={c.label3} />
              <Text size={12} color={c.label2}>还没有音源脚本，导入后即可使用</Text>
            </View>
            )}

        <View style={styles.footer}>
          <SoftButton
            style={styles.footerBtn}
            label={sourceProbeChecking ? `实测中 ${sourceProbeCheckedCount}/${enabledTargetCount}` : '检测全部'}
            icon={sourceProbeChecking ? undefined : 'available_updates'}
            loading={sourceProbeChecking}
            disabled={sourceProbeChecking || !ordered.length}
            onPress={handleCheckAll}
          />
          <SoftButton
            style={styles.footerBtn}
            tone="ghost"
            label="管理脚本"
            icon="add_folder"
            onPress={handleOpenManager}
          />
        </View>

        {/* 各音源分别实测：逐个切换脚本走「搜索 + 取流」，一眼看出哪个能用 */}
        <TouchableOpacity
          style={[styles.platformCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.7}
          onPress={() => { setSourceProbeOpen(open => !open) }}
        >
          <View style={styles.platformHead}>
            <Text size={13.5} color={c.label} style={styles.platformTitle}>各音源实测结果</Text>
            <View style={styles.platformHeadRight}>
              {sourceProbeChecking
                ? <ActivityIndicator size={11} color={c.accent} />
                : sourceProbeCheckedCount
                  ? <Text size={11} color={c.label3}>{`已测 ${sourceProbeCheckedCount}/${enabledTargetCount}`}</Text>
                  : <Text size={11} color={c.label3}>未检测</Text>}
              <Icon
                name="chevron-left"
                size={11}
                color={c.label3}
                style={{ transform: [{ rotate: sourceProbeOpen ? '90deg' : '-90deg' }] }}
              />
            </View>
          </View>
        </TouchableOpacity>

        {sourceProbeOpen
          ? (
              <View style={[styles.platformBody, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                <View style={styles.platformBodyHint}>
                  <Text size={10.5} color={c.label3}>
                    {sourceProbeChecking
                      ? `正在逐个切换音源实测（搜索 + 取流）… ${sourceProbeCheckingId ? (ordered.find(i => i.id === sourceProbeCheckingId)?.name ?? '') : ''}`
                      : `${lastProbeAt ? `上次检测：${formatTime(lastProbeAt)} · ` : ''}逐个切换到每个音源脚本，实测它在各平台能否真正「搜索到并取到播放地址」`}
                  </Text>
                </View>
                {ordered.filter(item => enabledList.includes(item.id)).map((item, index) => {
                  const result = probeCache.results[item.id]
                  return (
                    <View key={item.id}>
                      {index > 0 ? <View style={[styles.platformDivider, { backgroundColor: c.separator }]} /> : null}
                      <SourceProbeRow
                        item={item}
                        result={result}
                        checking={sourceProbeChecking && sourceProbeCheckingId === item.id}
                        isPrimary={apiSource === item.id}
                      />
                    </View>
                  )
                })}
              </View>
            )
          : null}

        <Note>
          检测分两步：先逐个脚本验证能否加载初始化，再逐个切换到每个脚本实测各平台「搜索 + 取流」。检测过程中会临时切换脚本，请先不要切歌。
        </Note>
      </Section>

      <Section title="音质">
        <Block style={styles.qualityBlock}>
          <Chips
            options={QUALITY_OPTIONS}
            value={String(playQuality ?? '128k')}
            onChange={value => { updateSetting({ 'player.playQuality': value as LX.Quality }) }}
            style={styles.qualityChips}
          />
          <Text size={11} color={c.label2} style={styles.qualityDesc}>
            优先请求所选档位，音源不支持时自动降级到可用音质。
          </Text>
        </Block>
      </Section>

      <UserApiEditModal ref={modalRef} />
    </>
  )
})

const styles = createStyle({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  summaryText: {
    flex: 1,
    paddingRight: 12,
  },
  summaryName: {
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  summaryDesc: {
    marginTop: 4,
    lineHeight: 15,
  },
  summaryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    position: 'relative',
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  avatarText: {
    fontWeight: '700',
  },
  info: {
    flex: 1,
    paddingRight: 8,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontWeight: '600',
    flexShrink: 1,
  },
  tag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
  },
  tagText: {
    fontWeight: '600',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 3,
  },
  sourceLine: {
    marginTop: 3,
  },
  updateLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  updateText: {
    flex: 1,
  },
  updateBtn: {
    paddingVertical: 1,
    paddingHorizontal: 2,
  },
  statusText: {
    fontWeight: '600',
  },
  statusSpin: {
    width: 12,
  },
  checkBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  switchBtn: {
    paddingLeft: 10,
    paddingVertical: 6,
  },
  empty: {
    paddingVertical: 22,
    alignItems: 'center',
    gap: 8,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
  },
  footerBtn: {
    flex: 1,
  },
  qualityBlock: {
    paddingTop: 0,
  },
  qualityChips: {
    paddingTop: 12,
    paddingBottom: 4,
  },
  qualityDesc: {
    marginTop: 6,
    lineHeight: 16,
  },
  platformCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 14,
  },
  platformHead: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  platformTitle: {
    fontWeight: '700',
    flex: 1,
  },
  platformHeadRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  platformScore: {
    fontWeight: '800',
  },
  platformBody: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    marginTop: -1,
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  platformBodyHint: {
    paddingVertical: 10,
  },
  platformDivider: {
    height: StyleSheet.hairlineWidth,
  },
  platformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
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
    gap: 6,
  },
  platformName: {
    fontWeight: '600',
  },
  platformDetail: {
    lineHeight: 15,
    marginTop: 3,
  },
  platformRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  platformStatus: {
    fontWeight: '600',
  },
  platformScoreText: {
    fontWeight: '700',
  },
  sourceProbeRow: {
    paddingVertical: 12,
  },
  sourceProbeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sourceProbeNameRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sourceProbeDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 10,
  },
  sourceProbeDotCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
})

import { memo, useCallback, useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { useUserApiList } from '@/store/userApi'
import { createStyle } from '@/utils/tools'
import musicSdk from '@/utils/musicSdk'

/**
 * 平台支持与可用性
 *
 * 本软件不内置任何音源脚本，所有可用的音乐平台都来自用户自行导入的音源。
 * 因此这里展示的是：
 *  - 已启用的音源脚本声明覆盖了哪些平台、能提供哪些音质档位；
 *  - 实测可用性：依次请求各平台接口，看当前网络下是否真的可达。
 * 注意各平台模块内部同样用 _requestObj 复用请求句柄，
 * 所以检测必须串行，不能并发（并发会互相 cancelHttp）。
 */

interface PlatformProbeResult {
  status: 'ok' | 'fail'
  ms: number
  message?: string
}

const PLATFORMS = [
  { id: 'kw', name: '酷我音乐', short: '酷我', color: '#4C7EF3' },
  { id: 'kg', name: '酷狗音乐', short: '酷狗', color: '#4A86D8' },
  { id: 'tx', name: 'QQ 音乐', short: 'QQ', color: '#5C9EF0' },
  { id: 'wy', name: '网易云音乐', short: '网易', color: '#35B7A8' },
  { id: 'mg', name: '咪咕音乐', short: '咪咕', color: '#6E86D9' },
] as const

type PlatformId = typeof PLATFORMS[number]['id']

const PROBE_TIMEOUT = 9000

const probePlatform = async(id: PlatformId): Promise<PlatformProbeResult> => {
  const start = Date.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const mod = (musicSdk as any)[id]?.hotSearch
    if (!mod?.getList) throw new Error('该平台没有可用接口')
    await Promise.race([
      Promise.resolve(mod.getList()).then((res: any) => {
        if (!res || !Array.isArray(res.list) || !res.list.length) throw new Error('接口返回空数据')
        return res
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => { reject(new Error('连接超时')) }, PROBE_TIMEOUT)
      }),
    ])
    return { status: 'ok', ms: Date.now() - start }
  } catch (err) {
    return {
      status: 'fail',
      ms: Date.now() - start,
      message: err instanceof Error ? err.message : String(err),
    }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

const StatusBadge = ({ result, checking }: { result?: PlatformProbeResult, checking: boolean }) => {
  const c = useParallaxColors()
  if (checking) return <ActivityIndicator size="small" color={c.accent} />
  if (!result) return <Text size={10.5} color={c.label3}>未检测</Text>
  if (result.status === 'ok') {
    return <Text size={10.5} color="#2E9E6B" style={styles.statusText}>{`可用 ${result.ms}ms`}</Text>
  }
  return (
    <Text size={10.5} color="#D9483F" style={styles.statusText} numberOfLines={1}>
      {result.message === '连接超时' ? '超时' : '不可用'}
    </Text>
  )
}

export default memo(({ hideHeader = false }: { hideHeader?: boolean }) => {
  const c = useParallaxColors()
  const apiList = useUserApiList()
  const apiSourceList = useSettingValue('common.apiSourceList')
  const [results, setResults] = useState<Partial<Record<PlatformId, PlatformProbeResult>>>({})
  const [checkingId, setCheckingId] = useState<PlatformId | ''>('')
  const [checking, setChecking] = useState(false)

  const enabledIds = useMemo(() => Array.isArray(apiSourceList) ? apiSourceList : [], [apiSourceList])

  /** 每个平台被哪些已启用音源脚本覆盖，以及这些脚本能给出的音质档位 */
  const coverage = useMemo(() => {
    const map = {} as Record<PlatformId, string[]>
    for (const p of PLATFORMS) map[p.id] = []
    for (const api of apiList) {
      if (!enabledIds.includes(api.id) || !api.sources) continue
      for (const p of PLATFORMS) {
        const info = api.sources[p.id]
        if (!info) continue
        const qualitys = Array.isArray(info.qualitys) ? info.qualitys.map(String) : []
        map[p.id].push(`${api.name}${qualitys.length ? ` (${qualitys.join('/')})` : ''}`)
      }
    }
    return map
  }, [apiList, enabledIds])

  const okCount = useMemo(() => PLATFORMS.filter(p => results[p.id]?.status === 'ok').length, [results])
  const checkedCount = useMemo(() => Object.keys(results).length, [results])

  const handleCheckAll = useCallback(async() => {
    if (checking) return
    setChecking(true)
    setResults({})
    try {
      // 串行：平台模块内部复用 _requestObj，并发会互相取消请求
      for (const p of PLATFORMS) {
        setCheckingId(p.id)
        const result = await probePlatform(p.id)
        setResults(prev => ({ ...prev, [p.id]: result }))
      }
    } finally {
      setCheckingId('')
      setChecking(false)
    }
  }, [checking])

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        {hideHeader
          ? <View style={styles.headText} />
          : (
              <View style={styles.headText}>
                <Text size={15} color={c.label} style={styles.headTitle}>平台支持与可用性</Text>
                <Text size={11.5} color={c.label3} style={styles.headSub}>
                  已导入音源覆盖的平台，以及当前网络下的实测连通结果
                </Text>
              </View>
            )}
        <TouchableOpacity
          style={[styles.refreshBtn, { backgroundColor: c.fill }]}
          activeOpacity={0.6}
          disabled={checking}
          onPress={handleCheckAll}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="检测全部平台"
        >
          {checking
            ? <ActivityIndicator size="small" color={c.label2} />
            : <Icon name="available_updates" size={13} color={c.label2} />}
        </TouchableOpacity>
      </View>

      <View style={[styles.summary, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <View style={styles.summaryItem}>
          <Text size={17} color={c.accentText} style={styles.summaryValue}>{`${okCount}/${PLATFORMS.length}`}</Text>
          <Text size={10} color={c.label3}>平台可用</Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: c.separator }]} />
        <View style={styles.summaryItem}>
          <Text size={17} color={c.label} style={styles.summaryValue}>{`${enabledIds.length}`}</Text>
          <Text size={10} color={c.label3}>启用音源</Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: c.separator }]} />
        <View style={styles.summaryItem}>
          <Text size={17} color={c.label} style={styles.summaryValue}>{`${checkedCount}/${PLATFORMS.length}`}</Text>
          <Text size={10} color={c.label3}>已检测</Text>
        </View>
      </View>

      {PLATFORMS.map(p => {
        const covers = coverage[p.id]
        return (
          <View key={p.id} style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
            <View style={styles.row}>
              <View style={[styles.dot, { backgroundColor: p.color }]}>
                <Text size={10} color="#fff" style={styles.dotText}>{p.short}</Text>
              </View>
              <View style={styles.rowText}>
                <Text size={14} color={c.label} style={styles.platformName}>{p.name}</Text>
                <Text size={10.5} color={c.label3} numberOfLines={1}>
                  {covers.length ? `${covers.length} 个音源覆盖` : '暂无音源覆盖'}
                </Text>
              </View>
              <StatusBadge result={results[p.id]} checking={checkingId === p.id} />
            </View>
            <View style={[styles.coverRow, { borderTopColor: c.separator }]}>
              <Text size={10} color={c.label3} style={styles.coverLabel}>音源覆盖</Text>
              <Text size={10.5} color={covers.length ? c.label2 : c.label3} style={styles.coverValue} numberOfLines={2}>
                {covers.length ? covers.join(' · ') : '未导入覆盖该平台的音源脚本'}
              </Text>
            </View>
          </View>
        )
      })}

      <Text size={10.5} color={c.label3} style={styles.footnote}>
        检测依次请求各平台热搜接口并统计耗时，只说明当前网络下接口是否可达；不代表每首歌都能取到播放地址。切换网络或音源脚本后可点右上角重新检测。
      </Text>
    </View>
  )
})

const styles = createStyle({
  container: {
    paddingTop: 4,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingBottom: 10,
    gap: 8,
  },
  headText: {
    flex: 1,
  },
  headTitle: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  headSub: {
    marginTop: 3,
    lineHeight: 16,
  },
  refreshBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    marginBottom: 10,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontWeight: '700',
    marginBottom: 2,
  },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 24,
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: {
    fontWeight: '700',
  },
  rowText: {
    flex: 1,
  },
  platformName: {
    fontWeight: '600',
    marginBottom: 2,
  },
  statusText: {
    fontWeight: '600',
  },
  coverRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 9,
    paddingTop: 8,
    gap: 8,
  },
  coverLabel: {
    width: 52,
  },
  coverValue: {
    flex: 1,
    lineHeight: 15,
  },
  footnote: {
    paddingHorizontal: 4,
    lineHeight: 15,
    marginTop: 2,
  },
})

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, TouchableOpacity, View } from 'react-native'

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
import { setApiSource } from '@/core/apiSource'
import { probeApiSource, type SourceCheckResult } from '@/core/apiSourceCheck'
import UserApiEditModal, { type UserApiEditModalType } from './UserApiEditModal'

type ResultMap = Record<string, SourceCheckResult>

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

/** 检测结果：不再用彩色胶囊，改成一行小字，减少色块噪音 */
const StatusText = memo(({ result, checking }: { result?: SourceCheckResult, checking?: boolean }) => {
  const c = useParallaxColors()

  if (checking) return <ActivityIndicator size={10} color={c.accent} style={styles.statusSpin} />
  if (!result) return <Text size={10.5} color={c.label3}>未检测</Text>
  if (result.status === 'ok') return <Text size={10.5} color="#2E9E5B" style={styles.statusText}>{`${result.ms}ms`}</Text>
  if (result.status === 'skipped') return <Text size={10.5} color={c.label3}>跳过</Text>
  return <Text size={10.5} color="#D9483F" style={styles.statusText}>{result.message === '初始化超时' ? '超时' : '失败'}</Text>
})

const SourceRow = memo(({ item, enabled, isPrimary, result, checking, onToggle, onMakePrimary, onCheck }: {
  item: LX.UserApi.UserApiInfo
  enabled: boolean
  isPrimary: boolean
  result?: SourceCheckResult
  checking: boolean
  onToggle: (id: string, enabled: boolean) => void
  onMakePrimary: (id: string) => void
  onCheck: (id: string) => void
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

  const versionText = item.version ? (/^\d/.test(item.version) ? `v${item.version}` : item.version) : ''
  const initial = (item.name || '?').trim().slice(0, 1).toUpperCase()
  const platformText = Object.keys(item.sources ?? {}).map(id => PLATFORM_LABEL[id] ?? id).join(' / ')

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
            {isPrimary && enabled
              ? (
                  <View style={[styles.tag, { backgroundColor: c.accentSoft }]}>
                    <Text size={9} color={c.accentText} style={styles.tagText}>默认</Text>
                  </View>
                )
              : null}
          </View>
          <View style={styles.metaLine}>
            <StatusText result={result} checking={checking} />
            {versionText ? <Text size={10.5} color={c.label3}>{versionText}</Text> : null}
            {item.author ? <Text size={10.5} color={c.label3} numberOfLines={1}>{item.author}</Text> : null}
          </View>
          {platformText
            ? <Text size={10.5} color={c.label3} numberOfLines={1} style={styles.sourceLine}>{`支持平台 ${platformText}`}</Text>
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

  const [results, setResults] = useState<ResultMap>({})
  const [checkingId, setCheckingId] = useState('')
  const [checking, setChecking] = useState(false)
  const [singleChecking, setSingleChecking] = useState(false)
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

  const handleCheckAll = useCallback(async() => {
    if (checking || singleChecking) return
    if (!ordered.length) {
      toast('还没有导入音源脚本')
      return
    }
    setChecking(true)
    setResults({})
    try {
      for (const item of ordered) {
        setCheckingId(item.id)
        // 原生层单实例，只能逐个加载检测
        const result = await probeApiSource(item.id)
        setResults(prev => ({ ...prev, [result.id]: result }))
      }
    } finally {
      setCheckingId('')
      setChecking(false)
      // 检测过程替换了原生脚本，把当前生效音源装载回去
      if (apiSource) setApiSource(apiSource)
    }
  }, [checking, singleChecking, ordered, apiSource])

  /** 只检测一个音源：原生层同样是单实例，检测后要把当前生效音源装回去 */
  const handleCheckOne = useCallback(async(id: string) => {
    if (checking || singleChecking) return
    setSingleChecking(true)
    setCheckingId(id)
    try {
      const result = await probeApiSource(id)
      setResults(prev => ({ ...prev, [result.id]: result }))
    } finally {
      setCheckingId('')
      setSingleChecking(false)
      if (apiSource) setApiSource(apiSource)
    }
  }, [checking, singleChecking, apiSource])

  const checkedCount = Object.keys(results).length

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
              result={results[item.id]}
              checking={checkingId === item.id}
              onToggle={handleToggle}
              onMakePrimary={handleMakePrimary}
              onCheck={handleCheckOne}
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
            label={checking ? `检测中 ${checkedCount}/${ordered.length}` : '检测全部'}
            icon={checking ? undefined : 'available_updates'}
            loading={checking}
            disabled={checking || singleChecking || !ordered.length}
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

        <Note>
          检测只验证脚本能否加载初始化，不代表每个平台的取流都通；检测过程中会临时切换脚本，请先不要切歌。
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
})

import { memo, useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'

import Section from '../../components/Section'
import { Block, Chips, MetricRow, SoftButton } from '../../components/Controls'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { sizeFormate } from '@/utils'
import {
  clearLyric,
  clearMusicUrl,
  clearOtherSource,
  getMetaCache,
} from '@/utils/data'
import { clearAppCache, getAppCacheSize } from '@/utils/nativeModules/cache'
import { clearCache, getCacheSize } from '@/plugins/player/utils'
import {
  confirmDialog,
  createStyle,
  resetIgnoringBatteryOptimizationCheck,
  resetNotificationPermissionCheck,
  toast,
} from '@/utils/tools'

const LIMIT_OPTIONS = [
  { value: '', label: '关闭' },
  { value: '256', label: '256 MiB' },
  { value: '512', label: '512 MiB' },
  { value: '1024', label: '1 GiB' },
  { value: '2048', label: '2 GiB' },
]

type CacheInfo = {
  otherSourceKeys: null | string[]
  lyricKeys: null | string[]
}

export default memo(() => {
  const t = useI18n()
  const c = useParallaxColors()
  const cacheSize = useSettingValue('player.cacheSize')

  const [cacheText, setCacheText] = useState<string | null>(null)
  const [info, setInfo] = useState<CacheInfo>({ otherSourceKeys: null, lyricKeys: null })
  const [clearing, setClearing] = useState(false)
  const [clearingOther, setClearingOther] = useState(false)
  const [clearingLyric, setClearingLyric] = useState(false)

  const refreshSize = useCallback(() => {
    void Promise.all([getAppCacheSize(), getCacheSize()]).then(([appSize, playSize]) => {
      setCacheText(sizeFormate(appSize + playSize))
    })
  }, [])

  const refreshMeta = useCallback(() => {
    void getMetaCache().then(next => {
      setInfo({ otherSourceKeys: next.otherSourceKeys, lyricKeys: next.lyricKeys })
    })
  }, [])

  useEffect(() => {
    refreshSize()
    refreshMeta()
  }, [refreshSize, refreshMeta])

  const handleClearAll = useCallback(() => {
    void confirmDialog({
      message: t('confirm_tip'),
      confirmButtonText: t('list_remove_tip_button'),
    }).then(confirm => {
      if (!confirm) return
      setClearing(true)
      void Promise.all([
        clearAppCache(),
        clearCache(),
        clearMusicUrl(),
        resetNotificationPermissionCheck(),
        resetIgnoringBatteryOptimizationCheck(),
      ]).then(() => {
        toast(t('setting_other_cache_clear_success_tip'))
      }).finally(() => {
        setClearing(false)
        refreshSize()
        refreshMeta()
      })
    })
  }, [refreshMeta, refreshSize, t])

  const handleClearOther = useCallback(() => {
    if (!info.otherSourceKeys?.length) return
    setClearingOther(true)
    void clearOtherSource(info.otherSourceKeys).then(() => {
      toast(t('setting_other_cache_clear_success_tip'))
    }).finally(() => {
      setClearingOther(false)
      refreshMeta()
    })
  }, [info.otherSourceKeys, refreshMeta, t])

  const handleClearLyric = useCallback(() => {
    if (!info.lyricKeys?.length) return
    setClearingLyric(true)
    void clearLyric(info.lyricKeys).then(() => {
      toast(t('setting_other_cache_clear_success_tip'))
    }).finally(() => {
      setClearingLyric(false)
      refreshMeta()
    })
  }, [info.lyricKeys, refreshMeta, t])

  const handleLimit = useCallback((value: string) => {
    updateSetting({ 'player.cacheSize': value })
    toast(t('setting_play_cache_size_save_tip'))
  }, [t])

  const otherCount = info.otherSourceKeys?.length
  const lyricCount = info.lyricKeys?.length

  return (
    <>
      <Section title="缓存占用">
        <MetricRow
          title="播放与图片缓存"
          note="歌曲试听缓存、封面与图片"
          value={cacheText == null ? '统计中…' : cacheText}
          actionLabel="清理"
          onAction={handleClearAll}
          actionLoading={clearing}
        />
        <MetricRow
          title="其他源数据"
          note="其他平台歌曲信息与播放地址"
          value={otherCount == null ? '统计中…' : `${otherCount} 项`}
          actionLabel="清理"
          onAction={handleClearOther}
          actionLoading={clearingOther}
        />
        <MetricRow
          title="歌词缓存"
          note="已下载的原始歌词"
          value={lyricCount == null ? '统计中…' : `${lyricCount} 项`}
          actionLabel="清理"
          onAction={handleClearLyric}
          actionLoading={clearingLyric}
        />
        <Block style={styles.allBlock}>
          <SoftButton
            tone="danger"
            icon="eraser"
            label="清理全部缓存"
            loading={clearing}
            onPress={handleClearAll}
          />
        </Block>
      </Section>

      <Section title="缓存上限">
        <Block style={styles.limitBlock}>
          <Chips
            options={LIMIT_OPTIONS}
            value={String(cacheSize ?? '')}
            onChange={handleLimit}
            style={styles.chips}
          />
          <Text size={11} color={c.label2} style={styles.limitDesc}>
            超出上限后会自动清理最早缓存的歌曲；修改后需重启应用生效。
          </Text>
        </Block>
      </Section>
    </>
  )
})

const styles = createStyle({
  allBlock: {
    paddingTop: 4,
    paddingBottom: 14,
  },
  limitBlock: {
    paddingTop: 0,
    paddingBottom: 14,
  },
  chips: {
    paddingTop: 12,
    paddingBottom: 4,
  },
  limitDesc: {
    marginTop: 8,
    lineHeight: 16,
  },
})

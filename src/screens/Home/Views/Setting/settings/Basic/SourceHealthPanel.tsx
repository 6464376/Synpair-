import { memo, useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useUserApiList } from '@/store/userApi'
import { useSettingValue } from '@/store/setting/hook'
import {
  getHealthTable,
  getHealthSummary,
  resetSourceHealth,
  subscribeSourceHealth,
} from '@/core/sourceHealth'
import { createStyle, toast } from '@/utils/tools'
import { Block, MetricRow, Note, SoftButton } from '../../components/Controls'

/**
 * 音源健康档案
 *
 * 和「音源可用性检测」互补：
 *  - 检测页是手动点一次的实测快照；
 *  - 这里是每次真实播放累积出来的长期成功率，用来解释「为什么老是播不出来」。
 */
export default memo(() => {
  const c = useParallaxColors()
  const apiList = useUserApiList()
  const currentApi = useSettingValue('common.apiSource')
  const [version, forceUpdate] = useState(0)

  useEffect(() => subscribeSourceHealth(() => {
    forceUpdate(v => v + 1)
  }), [])

  const nameMap = useMemo(() => {
    const map = new Map<string, string>()
    apiList.forEach(item => {
      if (item?.id) map.set(item.id, item.name || item.id)
    })
    return map
  }, [apiList])

  const rows = useMemo(() => {
    const table = getHealthTable()
    return Object.keys(table)
      .filter(id => {
        const entry = table[id]
        return entry && (entry.ok + entry.fail) > 0
      })
      .map(id => {
        const entry = table[id]
        const total = entry.ok + entry.fail
        return {
          id,
          name: nameMap.get(id) ?? id,
          entry,
          total,
          rate: total ? entry.ok / total : 0,
        }
      })
      .sort((a, b) => a.rate - b.rate || b.total - a.total)
    // version 变化表示统计有更新，需要重算
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nameMap, version])

  const summary = useMemo(() => {
    return getHealthSummary(apiList.map(item => item.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiList, version])

  const rateText = summary.averageRate == null
    ? '暂无数据'
    : `${Math.round(summary.averageRate * 100)}%`

  return (
    <>
      <Block>
        <MetricRow
          title="整体成功率"
          note={summary.tracked
            ? `已统计 ${summary.tracked} 个音源${summary.unhealthy ? ` · ${summary.unhealthy} 个状态不佳` : ''}`
            : '播放几次之后才会开始统计'}
          value={rateText}
        />
        {rows.length
          ? rows.map(row => {
            const bad = row.rate < 0.5 || row.entry.streakFail >= 3
            const color = row.rate >= 0.8 ? '#2E9E6B' : bad ? '#D9483F' : '#D98B2B'
            return (
              <View key={row.id} style={styles.row}>
                <View style={styles.rowMain}>
                  <View style={styles.nameLine}>
                    <Text size={14} color={c.label} numberOfLines={1} style={styles.name}>
                      {row.name}
                    </Text>
                    {row.id === currentApi
                      ? <Text size={10} color={c.accentText} style={styles.current}>当前</Text>
                      : null}
                  </View>
                  <Text size={11} color={c.label2} numberOfLines={1}>
                    {`成功 ${row.entry.ok} · 失败 ${row.entry.fail}${row.entry.lastError ? ` · ${row.entry.lastError}` : ''}`}
                  </Text>
                </View>
                <Text size={13} color={color} style={styles.rate}>{`${Math.round(row.rate * 100)}%`}</Text>
              </View>
            )
          })
          : (
            <Note>还没有记录。正常播放几次后，这里会自动累计每个音源的成功与失败次数。</Note>
            )}
        <View style={styles.actions}>
          <SoftButton
            label="清空统计"
            icon="eraser"
            onPress={() => {
              void resetSourceHealth().then(() => {
                toast('已清空')
              })
            }}
          />
        </View>
        <Note>自动换源时会优先尝试成功率高的音源，连续失败 3 次以上的会排到最后。</Note>
      </Block>
    </>
  )
})

const styles = createStyle({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(128,128,128,0.16)',
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  name: {
    flexShrink: 1,
  },
  current: {
    marginLeft: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'rgba(128,128,128,0.16)',
  },
  rate: {
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    marginTop: 12,
  },
})

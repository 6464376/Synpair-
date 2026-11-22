import { memo } from 'react'
import { StyleSheet, View, type DimensionValue } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'

/**
 * 听歌统计卡片（忠实还原自 Synpair 定制版 StatCard）。
 * Props：value（数值）、unit（单位，可空）、label（标签）。
 */
export const StatCard = memo(({ value, unit, label }: {
  value: number | string
  unit?: string
  label: string
}) => {
  const theme = useTheme()
  return (
    <View style={[styles.statCard, { backgroundColor: theme['c-primary-alpha-100'] }]}>
      <View style={styles.statValueRow}>
        <Text style={[styles.statValue, { color: theme['c-font'] }]} numberOfLines={1}>
          {String(value)}
        </Text>
        {unit ? (
          <Text style={[styles.statUnit, { color: theme['c-primary'] }]}>{String(unit)}</Text>
        ) : null}
      </View>
      <Text style={[styles.statLabel, { color: theme['c-font-label'] }]} numberOfLines={1}>
        {String(label)}
      </Text>
    </View>
  )
})

export interface StatDatum {
  plays: number
  label: string
  date?: string
}

/**
 * 听歌统计柱状图（按 plays 占比计算柱高，忠实还原 StatCard 外层 data 驱动图表）。
 */
export const StatChart = memo(({ data }: { data: StatDatum[] }) => {
  const theme = useTheme()
  const maxPlays = Math.max(1, ...data.map((d) => d.plays))
  return (
    <View style={styles.chart}>
      {data.map((item, i) => {
        const ratio = item.plays / maxPlays
        const heightPct: DimensionValue = `${Math.max(4, ratio * 100)}%`
        return (
          <View key={i} style={styles.chartCol}>
            <Text style={[styles.chartValue, { color: theme['c-font-label'] }]} numberOfLines={1}>
              {item.plays ? String(item.plays) : ''}
            </Text>
            <View style={styles.chartTrack}>
              <View
                style={[
                  styles.chartBar,
                  {
                    height: heightPct,
                    backgroundColor: item.plays
                      ? theme['c-primary']
                      : 'rgba(120, 120, 128, 0.14)',
                  },
                ]}
              />
            </View>
            <Text style={[styles.chartLabel, { color: theme['c-font-label'] }]} numberOfLines={1}>
              {String(item.label)}
            </Text>
          </View>
        )
      })}
    </View>
  )
})

/**
 * 24 小时听歌热力分布（忠实还原 StatCard 外层 hours 组件）。
 */
export const StatHoursChart = memo(({ hours }: { hours: number[] }) => {
  const theme = useTheme()
  const list: number[] = Array.isArray(hours) && hours.length === 24
    ? hours
    : new Array(24).fill(0)
  const maxVal = Math.max(1, ...list)
  const peakIndex = list.indexOf(Math.max(...list))
  return (
    <View style={styles.hoursWrap}>
      {list.map((value, i) => {
        const ratio = value / maxVal
        return (
          <View key={i} style={styles.hoursCell}>
            <View
              style={[
                styles.hoursBar,
                {
                  opacity: ratio,
                  backgroundColor: i === peakIndex ? theme['c-primary'] : theme['c-primary'],
                },
              ]}
            />
            {i % 6 === 0 ? (
              <Text style={[styles.hoursLabel, { color: theme['c-font-label'] }]} numberOfLines={1}>
                {i}
              </Text>
            ) : null}
          </View>
        )
      })}
    </View>
  )
})

const styles = StyleSheet.create({
  statCard: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  statValue: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  statUnit: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 3,
    marginBottom: 3,
  },
  statLabel: {
    fontSize: 11.5,
    marginTop: 3,
  },
  chart: {
    flexDirection: 'row',
    height: 150,
    alignItems: 'flex-end',
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  chartValue: {
    fontSize: 10.5,
    marginBottom: 3,
    height: 14,
  },
  chartTrack: {
    width: 16,
    flex: 1,
    justifyContent: 'flex-end',
  },
  chartBar: {
    width: '100%',
    borderRadius: 4,
    minHeight: 4,
  },
  chartLabel: {
    fontSize: 10.5,
    marginTop: 6,
    height: 16,
    lineHeight: 16,
    includeFontPadding: false,
  },
  hoursWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 60,
  },
  hoursCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  hoursBar: {
    width: 8,
    borderRadius: 2,
    minHeight: 2,
    height: '100%',
  },
  hoursLabel: {
    fontSize: 9,
    marginTop: 3,
  },
})

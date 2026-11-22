import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { createStyle, toast } from '@/utils/tools'
import { DEFAULT_NOTIFICATION_BUTTONS, NOTIFICATION_ACTION_IDS, refreshNotificationButtons } from '@/plugins/player/utils'

/** 系统媒体卡最多显示 5 个按钮（Android 的限制） */
const MAX_BUTTONS = 5

interface ActionMeta {
  key: string
  label: string
  desc: string
  icon: string
  rotate?: string
}

const ACTIONS: ActionMeta[] = [
  { key: 'prev', label: '上一首', desc: '上一曲', icon: 'prevMusic' },
  { key: 'play', label: '播放 / 暂停', desc: '主按钮，建议保留', icon: 'play' },
  { key: 'next', label: '下一首', desc: '下一曲', icon: 'nextMusic' },
  { key: 'love', label: '收藏', desc: '收藏 / 取消收藏当前歌曲', icon: 'love' },
  { key: 'desktopLyric', label: '桌面歌词', desc: '开关桌面悬浮歌词', icon: 'lyric-on' },
  { key: 'lockLyric', label: '歌词锁定', desc: '锁定 / 解锁桌面歌词，防止误触', icon: 'lyric-on' },
  { key: 'rewind', label: '快退 15 秒', desc: '后退一小段', icon: 'back-2' },
  { key: 'forward', label: '快进 15 秒', desc: '前进一小段', icon: 'back-2', rotate: '180deg' },
  { key: 'stop', label: '停止', desc: '停止播放并退出', icon: 'full_stop' },
]

const META_MAP: Record<string, ActionMeta> = ACTIONS.reduce((map, item) => {
  map[item.key] = item
  return map
}, {} as Record<string, ActionMeta>)

const sanitize = (list: unknown): string[] => {
  if (!Array.isArray(list)) return [...DEFAULT_NOTIFICATION_BUTTONS]
  const keys = list.filter((key): key is string => typeof key == 'string' && !!NOTIFICATION_ACTION_IDS[key] && !!META_MAP[key])
  if (!keys.length) return [...DEFAULT_NOTIFICATION_BUTTONS]
  // 播放/暂停是主按钮，必须有（没有它媒体卡就只剩几个小按钮了）
  return keys.includes('play') ? keys : ['play', ...keys]
}

/**
 * 通知栏按钮（媒体卡 / 锁屏卡片）
 * - 勾选要显示哪些按钮
 * - ↑↓ 调整显示顺序
 * 收藏 / 桌面歌词是我们在原生通知里额外加的自定义按钮。
 */
export default memo(() => {
  const c = useParallaxColors()
  const saved = useSettingValue('common.notificationButtons')
  const [keys, setKeys] = useState<string[]>(() => sanitize(saved))

  useEffect(() => { setKeys(sanitize(saved)) }, [saved])

  const apply = useCallback((next: string[]) => {
    setKeys(next)
    updateSetting({ 'common.notificationButtons': next })
    void refreshNotificationButtons()
  }, [])

  const enabled = keys
  const disabled = useMemo(() => ACTIONS.filter(item => !keys.includes(item.key)), [keys])

  const move = useCallback((index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= keys.length) return
    const next = [...keys]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    apply(next)
  }, [apply, keys])

  const remove = useCallback((key: string) => {
    if (key === 'play') {
      toast('播放/暂停是主按钮，不能移除')
      return
    }
    if (keys.length <= 1) {
      toast('至少要保留一个按钮')
      return
    }
    apply(keys.filter(item => item !== key))
  }, [apply, keys])

  const add = useCallback((key: string) => {
    if (keys.length >= MAX_BUTTONS) {
      toast(`最多只能放 ${MAX_BUTTONS} 个按钮`)
      return
    }
    apply([...keys, key])
  }, [apply, keys])

  const reset = useCallback(() => {
    apply([...DEFAULT_NOTIFICATION_BUTTONS])
    toast('已恢复默认按钮')
  }, [apply])

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <Text size={15} color={c.label} style={styles.headTitle}>通知栏按钮</Text>
        <Text size={11.5} color={c.label3} style={styles.headSub}>
          通知栏、锁屏那张播放卡上的按钮。勾选后可以调顺序，最多 {MAX_BUTTONS} 个。
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        {enabled.map((key, index) => {
          const meta = META_MAP[key]
          if (!meta) return null
          return (
            <View key={key} style={[styles.row, index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.separator } : null]}>
              <View style={[styles.iconWrap, { backgroundColor: c.accentSoft }]}>
                <Icon name={meta.icon} size={14} color={c.accentText} style={meta.rotate ? { transform: [{ rotate: meta.rotate }] } : undefined} />
              </View>
              <View style={styles.rowText}>
                <Text size={14} color={c.label} style={styles.rowLabel}>{meta.label}</Text>
                <Text size={10.5} color={c.label3} numberOfLines={1}>{meta.desc}</Text>
              </View>
              <TouchableOpacity
                style={styles.orderBtn}
                activeOpacity={0.6}
                disabled={index === 0}
                onPress={() => { move(index, -1) }}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                accessibilityLabel="上移"
              >
                <Icon name="chevron-right" size={13} color={index === 0 ? c.separator : c.label2} style={{ transform: [{ rotate: '-90deg' }] }} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.orderBtn}
                activeOpacity={0.6}
                disabled={index === enabled.length - 1}
                onPress={() => { move(index, 1) }}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                accessibilityLabel="下移"
              >
                <Icon name="chevron-right" size={13} color={index === enabled.length - 1 ? c.separator : c.label2} style={{ transform: [{ rotate: '90deg' }] }} />
              </TouchableOpacity>
              {key === 'play'
                ? <View style={styles.removeBtn} />
                : (
                  <TouchableOpacity
                    style={styles.removeBtn}
                    activeOpacity={0.6}
                    onPress={() => { remove(key) }}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    accessibilityLabel="移除"
                  >
                    <Icon name="close" size={12} color={c.label3} />
                  </TouchableOpacity>
                  )}
            </View>
          )
        })}
      </View>

      {disabled.length
        ? (
          <View style={styles.subHead}>
            <Text size={12} color={c.label3}>可添加</Text>
            <TouchableOpacity onPress={reset} activeOpacity={0.6} style={styles.resetBtn}>
              <Text size={11.5} color={c.accentText}>恢复默认</Text>
            </TouchableOpacity>
          </View>
          )
        : null}

      {disabled.length
        ? (
          <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
            {disabled.map((meta, index) => (
              <TouchableOpacity
                key={meta.key}
                style={[styles.row, index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.separator } : null]}
                activeOpacity={0.6}
                onPress={() => { add(meta.key) }}
              >
                <View style={[styles.iconWrap, { backgroundColor: c.fill2 }]}>
                  <Icon name={meta.icon} size={14} color={c.label2} style={meta.rotate ? { transform: [{ rotate: meta.rotate }] } : undefined} />
                </View>
                <View style={styles.rowText}>
                  <Text size={14} color={c.label2} style={styles.rowLabel}>{meta.label}</Text>
                  <Text size={10.5} color={c.label3} numberOfLines={1}>{meta.desc}</Text>
                </View>
                <Icon name="add-music" size={16} color={c.accentText} />
              </TouchableOpacity>
            ))}
          </View>
          )
        : null}

      <Text size={10.5} color={c.label3} style={styles.footnote}>
        按钮的图标、圆角、背景由系统媒体卡决定；这里控制的是「显示哪几个、按什么顺序」。
      </Text>
    </View>
  )
})

const styles = createStyle({
  container: {
    paddingTop: 4,
  },
  head: {
    paddingHorizontal: 4,
    paddingBottom: 10,
  },
  headTitle: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  headSub: {
    marginTop: 3,
    lineHeight: 16,
  },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontWeight: '600',
  },
  orderBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingTop: 16,
    paddingBottom: 8,
  },
  resetBtn: {
    paddingVertical: 2,
  },
  footnote: {
    paddingHorizontal: 4,
    paddingTop: 10,
    lineHeight: 15,
  },
})

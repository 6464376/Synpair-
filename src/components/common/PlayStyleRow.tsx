import { memo, useRef } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import DorpDownMenu from '@/components/common/DorpDownMenu'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { usePlayMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

export const PLAY_STYLES = [
  { action: 'vinyl', label: '唱片机' },
  { action: 'cover', label: '大封面' },
  { action: 'dual', label: '沉浸' },
  { action: 'circle', label: '圆盘头像' },
  { action: 'glass', label: '毛玻璃卡片' },
] as const

export type PlayStyleAction = typeof PLAY_STYLES[number]['action']

/**
 * 播放器样式行（忠实还原自 Synpair 定制版 PlayStyleRow）。
 * 点击弹出 5 种封面展示方式选择，写入 `player.playStyle`。
 */
export const PlayStyleRow = memo(() => {
  const theme = useTheme()
  const playStyle = useSettingValue('player.playStyle')
  const current = PLAY_STYLES.find((s) => s.action === playStyle)

  const onPress = (menu: { action: string; label: string }) => {
    if (menu.action !== playStyle) {
      updateSetting({ 'player.playStyle': menu.action as PlayStyleAction })
    }
  }

  return (
    <DorpDownMenu
      menus={[...PLAY_STYLES]}
      activeId={playStyle}
      onPress={onPress}
      center
      height={44}
    >
      <View style={styles.row}>
        <View style={styles.rowLeft}>
          <Icon name="album" size={16} color={theme['c-primary']} style={styles.rowIcon} />
          <Text size={15} color={theme['c-font']}>播放器样式</Text>
        </View>
        <View style={styles.rowRight}>
          <Text size={13.5} color={theme['c-font-label']}>
            {current ? current.label : '唱片机'}
          </Text>
          <Icon name="chevron-right" size={14} color={theme['c-font-label']} />
        </View>
      </View>
    </DorpDownMenu>
  )
})

/**
 * 歌曲换源行（忠实还原自 Synpair 定制版 ChangeSourceRow）。
 * 当前播放源非 local 时显示，点击触发换源。
 */
export const ChangeSourceRow = memo(({ onPress }: { onPress: () => void }) => {
  const theme = useTheme()
  const { musicInfo } = usePlayMusicInfo()
  if (!musicInfo || !('source' in musicInfo) || musicInfo.source === 'local') return null

  return (
    <TouchableOpacity style={styles.row} activeOpacity={0.6} onPress={onPress}>
      <View style={styles.rowLeft}>
        <Icon name="available_updates" size={16} color={theme['c-primary']} style={styles.rowIcon} />
        <Text size={15} color={theme['c-font']}>歌曲换源</Text>
      </View>
      <View style={styles.rowRight}>
        <Text size={12.5} color={theme['c-font-label']}>换一首同名的</Text>
        <Icon name="chevron-right" size={14} color={theme['c-font-label']} />
      </View>
    </TouchableOpacity>
  )
})

const styles = createStyle({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowIcon: {
    marginRight: 10,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
})

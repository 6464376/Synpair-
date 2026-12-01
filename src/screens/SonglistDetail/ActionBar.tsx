import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { pop } from '@/navigation'
import { useParallaxColors } from '@/theme/parallaxColors'
import commonState from '@/store/common/state'
import { handleCollect, handlePlay } from './listAction'
import songlistState from '@/store/songlist/state'
import { useI18n } from '@/lang'
import { useListInfo } from './state'

export default memo(() => {
  const c = useParallaxColors()
  const t = useI18n()
  const info = useListInfo()

  const back = () => {
    void pop(commonState.componentIds.songlistDetail!)
  }

  const handlePlayAll = () => {
    if (!songlistState.listDetailInfo.info.name) return
    void handlePlay(info.id, info.source, songlistState.listDetailInfo.list)
  }

  const handleCollection = () => {
    if (!songlistState.listDetailInfo.info.name) return
    void handleCollect(info.id, info.source, songlistState.listDetailInfo.info.name || info.name)
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={[styles.primary, { backgroundColor: c.accent }]} onPress={handlePlayAll} activeOpacity={0.8}>
        <Icon name="play" size={13} color="#fff" />
        <Text size={13.5} color="#fff" style={styles.primaryText}>{t('play_all')}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.secondary, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
        onPress={handleCollection}
        activeOpacity={0.7}
      >
        <Icon name="love" size={13} color={c.label2} />
        <Text size={13.5} color={c.label2} style={styles.secondaryText}>{t('collect_songlist')}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.back, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
        onPress={back}
        activeOpacity={0.7}
        accessibilityLabel={t('back')}
      >
        <Icon name="chevron-left-2" size={14} color={c.label2} />
      </TouchableOpacity>
    </View>
  )
})

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 15,
    paddingBottom: 10,
  },
  primary: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryText: {
    fontWeight: '700',
  },
  secondary: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryText: {
    fontWeight: '600',
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

import { memo, useCallback, useEffect, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { usePlayerMusicInfo, usePlayMusicInfo } from '@/store/player/hook'
import playerState from '@/store/player/state'
import { collectMusic, uncollectMusic } from '@/core/player/player'
import { getListMusics } from '@/core/list'
import { LIST_IDS } from '@/config/constant'
import { createStyle } from '@/utils/tools'

const SOURCE_LABEL: Record<string, string> = {
  kw: 'KW',
  kg: 'KG',
  tx: 'QQ',
  wy: 'WY',
  mg: 'MG',
  local: '本地',
}

/** 当前歌曲是否已在我喜欢列表里 */
const useIsLoved = (id?: string | null) => {
  const [loved, setLoved] = useState(false)

  const check = useCallback(() => {
    if (!id) return
    void getListMusics(LIST_IDS.LOVE).then(list => {
      setLoved(list.some(m => m.id == id))
    }).catch(() => {})
  }, [id])

  useEffect(() => {
    check()
    global.app_event.on('myListMusicUpdate', check)
    return () => { global.app_event.off('myListMusicUpdate', check) }
  }, [check])

  return loved
}

/**
 * 播放页歌曲信息：大标题 + 歌手 + 音源角标 + 收藏
 * 对应参考图里唱片下方的信息区。
 */
export default memo(() => {
  const c = useParallaxColors()
  const musicInfo = usePlayerMusicInfo()
  const { musicInfo: playMusicInfo } = usePlayMusicInfo()
  const source = playMusicInfo && ('progress' in playMusicInfo ? playMusicInfo.metadata.musicInfo.source : playMusicInfo.source)
  const rawId = playMusicInfo && ('progress' in playMusicInfo ? playMusicInfo.metadata.musicInfo.id : playMusicInfo.id)
  const loved = useIsLoved(rawId)

  const handleLove = () => {
    if (!rawId) return
    if (loved) uncollectMusic()
    else collectMusic()
  }

  return (
    <>
      <View style={styles.container}>
        <View style={styles.textWrap}>
          <Text size={24} color={c.label} style={styles.title} numberOfLines={1}>{musicInfo.name}</Text>
          <View style={styles.subRow}>
            <Text size={12.5} color={c.label3} numberOfLines={1} style={styles.singer}>{musicInfo.singer}</Text>
            {source
              ? (
                <View style={[styles.badge, { borderColor: c.separatorStrong }]}>
                  <Text size={8.5} color={c.label3} style={styles.badgeText}>{SOURCE_LABEL[source] ?? source.toUpperCase()}</Text>
                </View>
                )
              : null}
          </View>
        </View>
        <TouchableOpacity
          style={styles.loveBtn}
          activeOpacity={0.6}
          onPress={handleLove}
          accessibilityRole="button"
          accessibilityLabel={loved ? '取消收藏' : '收藏'}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Icon name="love" size={22} color={loved ? c.accent : c.label2} />
        </TouchableOpacity>
      </View>
    </>
  )
})

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 4,
  },
  textWrap: {
    flex: 1,
    paddingRight: 10,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },
  singer: {
    flexShrink: 1,
  },
  badge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  badgeText: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  loveBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

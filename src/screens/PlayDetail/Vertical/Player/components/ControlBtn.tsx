import { TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { playNext, playListById, playPrev, togglePlay } from '@/core/player/player'
import { getList } from '@/core/player/playInfo'
import { useIsPlay, usePlayMusicInfo } from '@/store/player/hook'
import { createStyle } from '@/utils/tools'
import { useParallaxColors } from '@/theme/parallaxColors'
import playerState from '@/store/player/state'
import { showMiniSheet } from '@/core/miniSheet'

const SideBtn = ({ icon, onPress, size = 26, color }: {
  icon: string
  onPress: () => void
  size?: number
  color?: string
}) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity style={styles.sideBtn} activeOpacity={0.5} onPress={onPress} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
      <Icon name={icon} color={color ?? c.label2} size={size} />
    </TouchableOpacity>
  )
}

/** 播放队列：把当前列表前 50 首列进迷你面板，点哪首播哪首 */
const useQueue = () => {
  const { musicInfo: playMusicInfo } = usePlayMusicInfo()
  const currentId = playMusicInfo && ('progress' in playMusicInfo ? playMusicInfo.metadata.musicInfo.id : playMusicInfo.id)
  return () => {
    const listId = playerState.playInfo.playerListId
    if (!listId) return
    const list = getList(listId)
    if (!list.length) return
    void showMiniSheet({
      title: '播放队列',
      subtitle: `共 ${list.length} 首 · 点击切换`,
      items: list.slice(0, 50).map((item, index) => {
        const music = item as LX.Music.MusicInfo
        return {
          key: music.id,
          label: `${index + 1}. ${music.name}`,
          active: music.id == currentId,
        }
      }),
    }).then(id => {
      if (id) void playListById(listId, id)
    })
  }
}

/**
 * 底部「播放和切歌」行：只放 5 颗，宽松排布。
 *
 * 之前一行硬塞 6 颗（播放模式 + 队列 + 上一首 + 播放 + 下一首 + 设置），
 * 图标挨得太紧。现在播放模式移到上方功能行的「更多」菜单第一项
 * （点开就是完整模式选择面板），这一行只保留播放/切歌相关操作。
 */
export default ({ onOpenSettings }: { onOpenSettings: () => void }) => {
  const c = useParallaxColors()
  const isPlay = useIsPlay()
  const showQueue = useQueue()

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.sideBtn} activeOpacity={0.5} onPress={showQueue} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
        <Icon name="list-order" color={c.label2} size={23} />
      </TouchableOpacity>
      <SideBtn icon="prevMusic" size={31} onPress={() => { void playPrev() }} />
      {/* 居中播放/暂停键 */}
      <TouchableOpacity
        style={[styles.playBtn, { backgroundColor: c.accent }]}
        activeOpacity={0.7}
        onPress={() => { togglePlay() }}
        accessibilityRole="button"
        accessibilityLabel={isPlay ? '暂停' : '播放'}
      >
        <Icon name={isPlay ? 'pause' : 'play'} color="#fff" size={26} />
      </TouchableOpacity>
      <SideBtn icon="nextMusic" size={31} onPress={() => { void playNext() }} />
      {/* 右侧这颗是「播放设置」，里面已经合并了原来的「更多」 */}
      <SideBtn icon="dots-vertical" size={24} onPress={onOpenSettings} color={c.label2} />
    </View>
  )
}

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  sideBtn: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowColor: '#000',
    elevation: 4,
  },
})

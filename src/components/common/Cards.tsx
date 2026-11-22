import { memo } from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'

/**
 * 定制版卡片组件集合（忠实还原自 Synpair 定制版）：
 * - BoardCard：榜单卡片（玻璃拟态，横向）
 * - ArtCard：艺术封面卡片（方形封面）
 * - Hero：编辑推荐大卡片（kicker + 大图）
 * - PlaylistArt：播放列表封面（圆形，可 active/fetching）
 * 全部使用 Synpair 语义色板（glass / label / fill / accentText 等）。
 */

/* ---------- BoardCard 榜单卡片 ---------- */
export interface BoardCardProps {
  name: string
  onPress?: () => void
}

export const BoardCard = memo(({ name, onPress }: BoardCardProps) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity style={[styles.boardCard, { backgroundColor: c.glass, borderColor: c.glassBorder, shadowColor: c.glassShadow }]} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.boardIcon}>
        <Icon name="leaderboard" size={15} color={c.accentText} />
      </View>
      <Text style={[styles.boardName, { color: c.label }]} numberOfLines={2}>{name}</Text>
      <Icon name="chevron-right" size={12} color={c.tertiary} />
    </TouchableOpacity>
  )
})

/* ---------- ArtCard 艺术封面卡片 ---------- */
export interface ArtCardProps {
  item: {
    img?: string
    onPress?: () => void
  }
  width: number
}

export const ArtCard = memo(({ item, width }: ArtCardProps) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity style={{ width }} activeOpacity={0.85} onPress={item.onPress}>
      <View style={[styles.artBox, { width, height: width, backgroundColor: c.fill, shadowColor: c.glassShadow }]}>
        {item.img ? (
          <Image source={{ uri: item.img }} style={[styles.artImg, { backgroundColor: c.fill }]} />
        ) : (
          <View style={[styles.artEmpty, { backgroundColor: c.fill }]}>
            <Icon name="album" size={28} color={c.tertiary} />
          </View>
        )}
      </View>
    </TouchableOpacity>
  )
})

/* ---------- Hero 编辑推荐大卡片 ---------- */
export interface HeroProps {
  item: {
    img?: string
    onPress?: () => void
  }
}

export const Hero = memo(({ item }: HeroProps) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity style={styles.hero} activeOpacity={0.9} onPress={item.onPress}>
      <Text style={[styles.heroKicker, { color: c.accentText }]}>编辑推荐</Text>
      <View style={[styles.heroArt, { backgroundColor: c.fill, shadowColor: c.glassShadow }]}>
        {item.img ? (
          <Image source={{ uri: item.img }} style={styles.heroArtImg} />
        ) : (
          <View style={[styles.artEmpty, { backgroundColor: c.fill }]}>
            <Icon name="album" size={34} color={c.tertiary} />
          </View>
        )}
      </View>
    </TouchableOpacity>
  )
})

/* ---------- PlaylistArt 播放列表封面 ---------- */
export interface PlaylistArtProps {
  cover?: string
  active?: boolean
  fetching?: boolean
  size?: number
}

export const PlaylistArt = memo(({ cover, active = false, fetching = false, size = 44 }: PlaylistArtProps) => {
  const c = useParallaxColors()
  const bg = cover ? undefined : active ? c.accent : c.fill
  const iconColor = fetching ? c.tertiary : active ? c.accent : c.secondary
  return (
    <View style={[styles.playlistArt, { width: size, height: size, borderRadius: size / 2, backgroundColor: cover ? undefined : bg }]}>
      {cover ? (
        <Image source={{ uri: cover }} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <Icon name="album" size={Math.round(size * 0.45)} color={iconColor} />
      )}
    </View>
  )
})

/* ---------- AppCard 音源卡片 ---------- */
export interface AppCardProps {
  /** 当前音源名（已解析） */
  sourceName: string
  /** 副文字（如音源描述） */
  subtitle?: string
  /** 音源图标 URL */
  iconUrl?: string
  onSwitchSource?: () => void
}

export const AppCard = memo(({ sourceName, subtitle, iconUrl, onSwitchSource }: AppCardProps) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity style={[styles.appCard, { backgroundColor: c.glass, borderColor: c.glassBorderSoft }]} activeOpacity={0.85} onPress={onSwitchSource}>
      <View style={styles.appCardInner}>
        {iconUrl ? (
          <Image source={{ uri: iconUrl }} style={styles.appIconImg} />
        ) : (
          <View style={[styles.appIconImg, { backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }]}>
            <Icon name="available_updates" size={20} color={c.accent} />
          </View>
        )}
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text size={15} color={c.label} numberOfLines={1}>{sourceName}</Text>
          {subtitle ? (
            <Text size={12} color={c.secondary} numberOfLines={1} style={{ marginTop: 3 }}>{subtitle}</Text>
          ) : null}
        </View>
        <Icon name="chevron-right" size={14} color={c.tertiary} />
      </View>
    </TouchableOpacity>
  )
})

const styles = createStyle({
  boardCard: {
    height: 72,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 2,
  },
  boardIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  boardName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
    marginRight: 4,
  },
  artBox: {
    borderRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
    overflow: 'hidden',
  },
  artEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artImg: {
    flex: 1,
    borderRadius: 8,
  },
  hero: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 8,
  },
  heroKicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  heroArt: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
    overflow: 'hidden',
  },
  heroArtImg: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  playlistArt: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  appCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  appCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  appIconImg: {
    width: 46,
    height: 46,
    borderRadius: 12,
  },
})

import { memo, useCallback, useState } from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'

import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useParallaxColors } from '@/theme/parallaxColors'
import { toast } from '@/utils/tools'
import { toImageUri } from '@/utils/fs'
import { openImageGallery } from '@/utils/nativeModules/utils'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'

/**
 * 全屏歌词自定义背景图：从相册挑一张喜欢的图，铺满整个全屏歌词页。
 * 仅对全屏歌词页生效，不影响播放详情页的歌词界面或主题背景。
 * 图片路径持久化在 playDetail.lyricBackgroundImage，空串表示未设置。
 */
export default memo(() => {
  const c = useParallaxColors()
  const bgImage = String(useSettingValue('playDetail.lyricBackgroundImage') ?? '')
  const [picking, setPicking] = useState(false)

  const pick = useCallback(async() => {
    if (picking) return
    setPicking(true)
    try {
      const path = await openImageGallery('fullscreen_lyric_bg.jpg')
      if (!path) return
      updateSetting({ 'playDetail.lyricBackgroundImage': path })
      toast('已设置全屏歌词背景图')
    } catch (err: any) {
      toast(`选择图片失败：${err?.message ?? '请重试'}`)
    } finally {
      setPicking(false)
    }
  }, [picking])

  const remove = useCallback(() => {
    updateSetting({ 'playDetail.lyricBackgroundImage': '' })
    toast('已移除全屏歌词背景图')
  }, [])

  return (
    <View style={styles.block}>
      <View style={styles.headRow}>
        <View style={styles.textWrap}>
          <Text size={14.5} color={c.label} style={styles.label}>全屏歌词背景图</Text>
          <Text size={11} color={c.label3} style={styles.desc}>从相册选一张图铺满全屏歌词页，只对全屏歌词生效</Text>
        </View>
      </View>

      {bgImage ? (
        <View style={styles.bgRow}>
          <Image source={{ uri: toImageUri(bgImage) }} style={styles.thumb} resizeMode="cover" />
          <View style={styles.bgText}>
            <Text size={12} color={c.label} numberOfLines={1}>已使用自定义背景</Text>
            <Text size={10} color={c.label3} numberOfLines={2}>{bgImage}</Text>
          </View>
          <TouchableOpacity
            style={[styles.removeBtn, { backgroundColor: c.fill }]}
            activeOpacity={0.6}
            onPress={remove}
            accessibilityRole="button"
            accessibilityLabel="移除背景图"
          >
            <Icon name="close" size={13} color={c.label2} />
          </TouchableOpacity>
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.pickBtn, { backgroundColor: c.accentSoft, borderColor: c.glassBorderSoft }]}
        activeOpacity={0.7}
        onPress={pick}
        accessibilityRole="button"
      >
        <Icon name="album" size={14} color={c.accentText} />
        <Text size={12.5} color={c.accentText} style={styles.pickBtnText}>
          {bgImage ? '重新选择图片（相册）' : '从相册选择图片'}
        </Text>
      </TouchableOpacity>
    </View>
  )
})

const styles = StyleSheet.create({
  block: {
    paddingVertical: 10,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textWrap: {
    flex: 1,
    paddingRight: 8,
    marginBottom: 6,
  },
  label: {
    letterSpacing: 0.1,
  },
  desc: {
    marginTop: 3,
    lineHeight: 15,
  },
  bgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  bgText: {
    flex: 1,
  },
  removeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 11,
  },
  pickBtnText: {
    fontWeight: '600',
  },
})

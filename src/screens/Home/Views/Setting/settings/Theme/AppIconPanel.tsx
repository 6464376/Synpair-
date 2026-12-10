import { memo, useCallback, useState } from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { openImageGallery } from '@/utils/nativeModules/utils'
import { toImageUri } from '@/utils/fs'
import { createStyle, toast } from '@/utils/tools'

/**
 * 软件图标：只保留默认图标，另提供「从相册选图」。
 *
 * 说明：Android 不允许应用在运行中把任意一张图片直接设为桌面图标
 * （桌面图标是打包时写进 APK 的静态资源）。相册选图只能先把图片
 * 选出来预览，真正变成图标需要把图片写入安装包重新打包。
 */
export default memo(() => {
  const c = useParallaxColors()
  const [customImg, setCustomImg] = useState<string>('')

  const pickImage = useCallback(async() => {
    const path = await openImageGallery()
    if (!path) return
    setCustomImg(path)
    toast('图片已选择，需重新打包后才能作为桌面图标生效')
  }, [])

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text size={14.5} color={c.label} style={styles.title}>软件图标</Text>
        <Text size={10.5} color={c.label3} style={styles.sub}>当前使用默认图标</Text>
      </View>

      {/* 默认图标 */}
      <View style={[styles.row, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <View style={[styles.swatch, { borderColor: c.accent }]}>
          <Image source={require('@/resources/images/app_icon.png')} style={styles.img} resizeMode="cover" />
        </View>
        <View style={styles.rowText}>
          <Text size={13.5} color={c.label} style={styles.rowTitle}>默认图标</Text>
          <Text size={10.5} color={c.label3}>Synpair 内置默认图标</Text>
        </View>
        <View style={[styles.check, { backgroundColor: c.accent }]}>
          <Icon name="checkbox-marked" size={10} color="#fff" />
        </View>
      </View>

      {/* 自定义图标预览 */}
      {customImg
        ? (
            <View style={[styles.row, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
              <View style={[styles.swatch, { borderColor: c.glassBorderSoft }]}>
                <Image source={{ uri: toImageUri(customImg) }} style={styles.img} resizeMode="cover" />
              </View>
              <View style={styles.rowText}>
                <Text size={13.5} color={c.label} style={styles.rowTitle}>自定义图标（预览）</Text>
                <Text size={10.5} color={c.label3} numberOfLines={1}>已选择，待打包生效</Text>
              </View>
            </View>
          )
        : null}

      {/* 从相册选图 */}
      <TouchableOpacity
        style={[styles.addBtn, { backgroundColor: c.accentSoft, borderColor: c.glassBorderSoft }]}
        activeOpacity={0.7}
        onPress={pickImage}
      >
        <Icon name="add_folder" size={14} color={c.accentText} />
        <Text size={12.5} color={c.accentText}>从相册选择图片</Text>
      </TouchableOpacity>

      <Text size={10} color={c.label3} style={styles.note}>
        安卓不允许应用在运行中把任意图片直接设为桌面图标（图标是打包时写进安装包的静态资源）。选好图片后，把这张图片发给我，我帮你写入安装包重新打包，桌面图标就会变成你选的图。
      </Text>
    </View>
  )
})

const styles = createStyle({
  wrap: {
    paddingVertical: 6,
  },
  head: {
    paddingHorizontal: 2,
    marginBottom: 10,
  },
  title: {
    fontWeight: '700',
  },
  sub: {
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    marginBottom: 10,
    gap: 12,
  },
  swatch: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '600',
  },
  check: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 11,
  },
  note: {
    marginTop: 10,
    lineHeight: 16,
    paddingHorizontal: 2,
  },
})

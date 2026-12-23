import { memo, useCallback, useState } from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { openImageGallery, changeAppIcon } from '@/utils/nativeModules/utils'
import { toImageUri } from '@/utils/fs'
import { createStyle, toast } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'

type AppIconKey = LX.AppSetting['theme.appIcon']

/**
 * 软件图标：内置多款图标点选即换（通过 activity-alias 运行时切换桌面图标，
 * 无需重新打包），另提供「从相册选图」预览。
 */
const PRESET_ICONS = [
  { id: 'default', name: '默认图标', desc: '心形灰白 · 默认', source: require('@/resources/images/app_icons/icon_heart.png') },
  { id: 'sy', name: 'SY 暖橙', desc: 'SY 字母 · 耳机 · 波形', source: require('@/resources/images/app_icons/icon_sy.png') },
  { id: 'waveform', name: '波形暗黑', desc: '黑白波形 · 极简', source: require('@/resources/images/app_icons/icon_waveform.png') },
  { id: 'note', name: '音符红', desc: '白色音符 · 红色底', source: require('@/resources/images/app_icons/icon_note.png') },
  { id: 'heart', name: '心形灰白', desc: '心形均衡器 · 灰白', source: require('@/resources/images/app_icons/icon_heart.png') },
  { id: 'infinity', name: '无限极简', desc: '无限符号 · 极简', source: require('@/resources/images/app_icons/icon_infinity.png') },
] as const

export default memo(() => {
  const c = useParallaxColors()
  const savedIcon = useSettingValue('theme.appIcon') as AppIconKey
  const [selected, setSelected] = useState<string>(savedIcon || 'default')
  const [customImg, setCustomImg] = useState<string>('')

  const handleSelect = useCallback((id: string) => {
    setSelected(id)
    setCustomImg('')
    updateSetting({ 'theme.appIcon': id as AppIconKey })
    void changeAppIcon(id).then(ok => {
      toast(ok ? '图标已切换' : '切换失败，请重试')
    })
  }, [])

  const pickImage = useCallback(async() => {
    const path = await openImageGallery('app_icon_custom.jpg')
    if (!path) return
    setSelected('custom')
    setCustomImg(path)
    toast('自定义图片仅预览，需重新打包后才能作为桌面图标生效')
  }, [])

  return (
    <View style={styles.wrap}>
      <Text size={10.5} color={c.label3} style={styles.sub}>点选即换，无需重新打包</Text>

      {/* 内置图标 */}
      <View style={styles.grid}>
        {PRESET_ICONS.map(item => {
          const active = selected === item.id
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.cell, { backgroundColor: c.glassCard, borderColor: active ? c.accent : c.glassBorderSoft }]}
              activeOpacity={0.7}
              onPress={() => { handleSelect(item.id) }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={item.name}
            >
              <View style={[styles.swatch, { borderColor: active ? c.accent : 'transparent' }]}>
                <Image source={item.source} style={styles.img} resizeMode="cover" />
              </View>
              <Text size={12} color={active ? c.accentText : c.label} style={[styles.cellName, active ? styles.cellNameActive : null]} numberOfLines={1}>
                {item.name}
              </Text>
              {active
                ? (
                    <View style={[styles.check, { backgroundColor: c.accent }]}>
                      <Icon name="checkbox-marked" size={9} color="#fff" />
                    </View>
                  )
                : null}
            </TouchableOpacity>
          )
        })}
      </View>

      {/* 自定义图标预览 */}
      {customImg
        ? (
            <View style={[styles.row, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
              <View style={[styles.swatch, { borderColor: c.accent }]}>
                <Image source={{ uri: toImageUri(customImg) }} style={styles.img} resizeMode="cover" />
              </View>
              <View style={styles.rowText}>
                <Text size={13.5} color={c.label} style={styles.rowTitle}>自定义图标（预览）</Text>
                <Text size={10.5} color={c.label3} numberOfLines={1}>已选择，待打包生效</Text>
              </View>
              <View style={[styles.check, { backgroundColor: c.accent }]}>
                <Icon name="checkbox-marked" size={10} color="#fff" />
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
        内置图标点选后立即切换桌面图标；「从相册选图」的任意图片无法在运行中直接设为桌面图标，仅作预览，需要重新打包才能生效。
      </Text>
    </View>
  )
})

const styles = createStyle({
  wrap: {
    paddingVertical: 6,
  },
  sub: {
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  cell: {
    width: '47%',
    flexGrow: 1,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    alignItems: 'center',
    gap: 7,
  },
  swatch: {
    width: 56,
    height: 56,
    borderRadius: 14,
    borderWidth: 2,
    // 实色白底：避免图标透明区域透出玻璃背景，导致图标和软件背景混在一起
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  cellName: {
    fontWeight: '600',
  },
  cellNameActive: {
    fontWeight: '800',
  },
  check: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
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
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '600',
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

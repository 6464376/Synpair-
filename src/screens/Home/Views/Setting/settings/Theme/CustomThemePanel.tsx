import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Image, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import ColorPicker from '@/components/common/ColorPicker'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { createStyle, toast } from '@/utils/tools'
import { showMiniSheet } from '@/core/miniSheet'
import { showAppDialog } from '@/core/appDialog'
import { SliderRow } from '../../components/Controls'
import FoldSection from '../../components/FoldSection'
import { existsFile, mkdir, privateStorageDirectoryPath, selectFile, toImageUri } from '@/utils/fs'
import { openImageGallery, openVideoGallery } from '@/utils/nativeModules/utils'
import { BUILTIN_BACKGROUNDS, builtinBgColor } from '@/config/builtinBackgrounds'
import BgHistoryList from '@/components/common/BgHistoryList'
import { addBgHistory, makeBgHistoryName, removeBgHistory, renameBgHistory } from '@/utils/bgHistory'

/**
 * 自定义主题（替代对当前 UI 不起作用的洛雪旧主题墙）
 *
 * 所有设置都写进 LX.AppSetting，useParallaxColors() / PageContent 会实时读取：
 *  - 主色：可拖拽 HSV 调色盘 + 预设色块 + 手动 HEX，实时预览
 *  - 主色透明度、玻璃质感强度
 *  - 背景图片：系统文件 / 手机相册 二选一，图片明显程度可调
 */

const PRESETS = [
  '#5A84E7', '#4C7EF3', '#5C9EF0', '#6E86D9',
  '#35B7A8', '#2E9E6B', '#7C6BE8', '#8E8E93',
  '#E4903C', '#D98324', '#E878A6', '#B9CDFF',
] as const

const DEFAULT = {
  accent: '#5A84E7',
  accentAlpha: 100,
  glassIntensity: 60,
  bgOpacity: 30,
}

export default memo(() => {
  const c = useParallaxColors()
  const theme = useTheme()
  const accent = useSettingValue('theme.customAccent') || DEFAULT.accent
  const accentAlpha = Number(useSettingValue('theme.customAccentAlpha') ?? DEFAULT.accentAlpha)
  const glassIntensity = Number(useSettingValue('theme.glassIntensity') ?? DEFAULT.glassIntensity)
  const bgImage = useSettingValue('theme.customBgImage') || ''
  const bgOpacity = Number(useSettingValue('theme.customBgOpacity') ?? DEFAULT.bgOpacity)
  const bgVideo = useSettingValue('theme.customBgVideo') || ''
  const bgHistory = useSettingValue('theme.bgHistory') ?? []

  const [hexInput, setHexInput] = useState(accent)
  const [pickerArmed, setPickerArmed] = useState(false)
  const [picking, setPicking] = useState(false)
  const [videoUrlDraft, setVideoUrlDraft] = useState('')
  const [showVideoUrl, setShowVideoUrl] = useState(false)
  const applyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setHexInput(accent)
  }, [accent])

  const writeAccent = useCallback((hex: string) => {
    const next = hex.toUpperCase()
    if (next === accent.toUpperCase()) return
    updateSetting({ 'theme.customAccent': next })
  }, [accent])

  // 拖动调色盘时 90ms 节流写设置：既能实时看到界面变化，又不会每帧都触发全树重渲染
  const handlePickerChange = useCallback((hex: string) => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
    applyTimer.current = setTimeout(() => { writeAccent(hex) }, 90)
  }, [writeAccent])

  const handlePickerComplete = useCallback((hex: string) => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
    writeAccent(hex)
  }, [writeAccent])

  const handleHex = useCallback(() => {
    const next = hexInput.trim().startsWith('#') ? hexInput.trim() : `#${hexInput.trim()}`
    if (!/^#[0-9a-fA-F]{6}$/.test(next)) {
      toast('请输入 6 位十六进制颜色，如 #5A84E7')
      return
    }
    writeAccent(next)
  }, [hexInput, writeAccent])

  const pickFromFile = useCallback(async() => {
    const dir = `${privateStorageDirectoryPath}/themes`
    try {
      if (!await existsFile(dir)) await mkdir(dir)
      const file = await selectFile({
        mimeTypes: ['image/*'],
        toPath: `${dir}/custom_bg_file.jpg`,
      })
      const path = file?.data
      if (!path) return
      updateSetting({ 'theme.customBgImage': path, 'theme.customBgVideo': '' })
      updateSetting({ 'theme.bgHistory': addBgHistory(bgHistory, { name: makeBgHistoryName(bgHistory, 'image'), path, kind: 'image' }) })
      toast('已设置背景图片，重启应用后生效')
    } catch (err: any) {
      toast(`选择图片失败：${err?.message ?? '请重试'}`)
    }
  }, [bgHistory])

  const pickFromGallery = useCallback(async() => {
    const path = await openImageGallery()
    if (!path) return
    updateSetting({ 'theme.customBgImage': path, 'theme.customBgVideo': '' })
    updateSetting({ 'theme.bgHistory': addBgHistory(bgHistory, { name: makeBgHistoryName(bgHistory, 'image'), path, kind: 'image' }) })
    toast('已设置背景图片，重启应用后生效')
  }, [bgHistory])

  const pickBuiltin = useCallback((key: string) => {
    updateSetting({ 'theme.customBgImage': key, 'theme.customBgVideo': '' })
    toast('已切换背景，重启应用后生效')
  }, [])

  const handleAddImage = useCallback(() => {
    if (picking) return
    setPicking(true)
    void showMiniSheet({
      title: '添加背景图片',
      subtitle: '选择从哪里挑一张图',
      items: [
        { key: 'file', label: '系统文件管理器', icon: 'add_folder' },
        { key: 'gallery', label: '手机相册 / 照片', icon: 'album' },
      ],
    }).then(key => {
      setPicking(false)
      if (key === 'file') void pickFromFile()
      else if (key === 'gallery') void pickFromGallery()
    })
  }, [picking, pickFromFile, pickFromGallery])

  const handleRemoveImage = useCallback(() => {
    updateSetting({ 'theme.customBgImage': '' })
    toast('已移除背景图片')
  }, [])

  const pickVideo = useCallback(async() => {
    const path = await openVideoGallery('global_bg_video')
    if (!path) {
      toast('选择视频失败，请重试')
      return
    }
    updateSetting({ 'theme.customBgVideo': path, 'theme.customBgImage': '' })
    updateSetting({ 'theme.bgHistory': addBgHistory(bgHistory, { name: makeBgHistoryName(bgHistory, 'video'), path, kind: 'video' }) })
  }, [bgHistory])

  const handleRemoveVideo = useCallback(() => {
    updateSetting({ 'theme.customBgVideo': '' })
    toast('已移除背景视频')
  }, [])

  const saveHistory = useCallback((next: LX.BgHistoryItem[]) => {
    updateSetting({ 'theme.bgHistory': next })
  }, [])

  const handleApplyHistory = useCallback((item: LX.BgHistoryItem) => {
    if (item.kind === 'video') {
      updateSetting({ 'theme.customBgVideo': item.path, 'theme.customBgImage': '' })
    } else {
      updateSetting({ 'theme.customBgImage': item.path, 'theme.customBgVideo': '' })
    }
    toast('已切换背景，重启应用后生效')
  }, [])

  const handleRenameHistory = useCallback((item: LX.BgHistoryItem, name: string) => {
    saveHistory(renameBgHistory(bgHistory, item.path, name))
  }, [bgHistory, saveHistory])

  const handleRemoveHistory = useCallback((item: LX.BgHistoryItem) => {
    saveHistory(removeBgHistory(bgHistory, item.path))
  }, [bgHistory, saveHistory])

  const applyVideoUrl = useCallback(() => {
    const url = videoUrlDraft.trim()
    if (!url) {
      toast('请先粘贴视频链接')
      return
    }
    if (!/^https?:\/\//i.test(url)) {
      toast('请输入 http(s) 开头的视频直链')
      return
    }
    updateSetting({ 'theme.customBgVideo': url, 'theme.customBgImage': '' })
    setVideoUrlDraft('')
    setShowVideoUrl(false)
  }, [videoUrlDraft])

  const handleReset = useCallback(() => {
    void showAppDialog({
      title: '恢复默认主题',
      message: '主色、透明度和背景图片都会回到默认值。',
      actions: [
        { key: 'cancel', text: '取消', kind: 'neutral' },
        { key: 'ok', text: '恢复默认', kind: 'confirm' },
      ],
    }).then(key => {
      if (key !== 'ok') return
      updateSetting({
        'theme.customAccent': DEFAULT.accent,
        'theme.customAccentAlpha': DEFAULT.accentAlpha,
        'theme.glassIntensity': DEFAULT.glassIntensity,
        'theme.customBgImage': 'builtin:pure-white',
        'theme.customBgVideo': '',
        'theme.customBgOpacity': DEFAULT.bgOpacity,
      })
      toast('已恢复默认主题')
    })
  }, [])

  return (
    <>
      {/* 实时预览：整块跟着主色 / 玻璃变化，不用退出去看效果 */}
      <View style={[styles.preview, { backgroundColor: c.glassCard, borderColor: c.glassBorder }]}>
        <View style={[styles.previewBar, { backgroundColor: c.accent }]} />
        <View style={styles.previewRow}>
          <View style={[styles.previewTile, { backgroundColor: c.accent }]}>
            <Icon name="album" size={19} color="#fff" />
          </View>
          <View style={styles.previewText}>
            <Text size={14.5} color={c.label} style={styles.previewTitle}>实时预览</Text>
            <Text size={10.5} color={c.label2} numberOfLines={1}>主色与玻璃会应用到所有页面</Text>
          </View>
          <View style={[styles.previewChip, { backgroundColor: c.accentSoft }]}>
            <Text size={10.5} color={c.accentText}>{accent.toUpperCase()}</Text>
          </View>
        </View>
        <View style={styles.previewChips}>
          <View style={[styles.miniChip, { backgroundColor: c.accentSoft }]}>
            <Text size={9.5} color={c.accentText}>文字</Text>
          </View>
          <View style={[styles.miniChip, { backgroundColor: c.fill }]}>
            <Text size={9.5} color={c.label2}>胶囊</Text>
          </View>
          <View style={[styles.miniChip, styles.miniGlass, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
            <Text size={9.5} color={c.label3}>玻璃卡</Text>
          </View>
        </View>
      </View>

      <FoldSection
        title="主题配色"
        desc={`当前 ${accent.toUpperCase()} · 预设色 / 拖动取色 / HEX`}
        dot={accent}
      >
        <Text size={11.5} color={c.label3} style={styles.groupTitle}>预设颜色</Text>
        <View style={styles.presetGrid}>
          {PRESETS.map(color => {
            const active = color.toLowerCase() === accent.toLowerCase()
            return (
              <TouchableOpacity
                key={color}
                style={[styles.preset, { backgroundColor: color, borderColor: active ? c.label : 'transparent' }]}
                activeOpacity={0.75}
                onPress={() => { writeAccent(color) }}
                accessibilityRole="button"
                accessibilityLabel={`使用颜色 ${color}`}
              >
                {active ? <Icon name="checkbox-marked" size={13} color="#fff" /> : null}
              </TouchableOpacity>
            )
          })}
        </View>

        <Text size={11.5} color={c.label3} style={styles.groupTitle}>拖动取色</Text>
        {/* 默认锁住：以前调色盘一直吃手指，想往下滑页面会误改颜色。
            现在要先点一下开启「取色模式」，取完点「完成」退出，滚动就恢复正常。 */}
        <View style={styles.pickerWrap}>
          <ColorPicker
            color={accent}
            onChange={handlePickerChange}
            onChangeComplete={handlePickerComplete}
            enabled={pickerArmed}
          />
          {!pickerArmed
            ? (
                <TouchableOpacity
                  style={[styles.pickerMask, { backgroundColor: theme.isDark ? 'rgba(20,16,28,0.45)' : 'rgba(255,255,255,0.55)' }]}
                  activeOpacity={0.8}
                  onPress={() => { setPickerArmed(true) }}
                >
                  <View style={[styles.pickerMaskPill, { backgroundColor: c.glassStrong, borderColor: c.glassBorderSoft }]}>
                    <Icon name="color-palette" size={13} color={c.accentText} />
                    <Text size={11.5} color={c.label} style={styles.pickerMaskText}>点一下开启取色</Text>
                  </View>
                </TouchableOpacity>
              )
            : null}
        </View>
        {pickerArmed
          ? (
              <TouchableOpacity
                style={[styles.pickerDone, { backgroundColor: c.accentSoft }]}
                activeOpacity={0.7}
                onPress={() => { setPickerArmed(false) }}
              >
                <Text size={12} color={c.accentText} style={styles.pickerDoneText}>完成取色</Text>
              </TouchableOpacity>
            )
          : null}

        <View style={[styles.hexRow, { backgroundColor: c.fill }]}>
          <View style={[styles.hexDot, { backgroundColor: accent }]} />
          <TextInput
            style={[styles.hexInput, { color: c.label }]}
            value={hexInput}
            onChangeText={setHexInput}
            placeholder="#5A84E7"
            placeholderTextColor={c.label3}
            maxLength={7}
            autoCapitalize="characters"
            onSubmitEditing={handleHex}
          />
          <TouchableOpacity style={[styles.hexBtn, { backgroundColor: c.accent }]} activeOpacity={0.8} onPress={handleHex}>
            <Text size={11.5} color="#fff" style={styles.hexBtnText}>应用</Text>
          </TouchableOpacity>
        </View>
      </FoldSection>

      <FoldSection
        title="透明度与玻璃质感"
        desc={`主色 ${accentAlpha}% · 玻璃 ${glassIntensity}%`}
        icon="eraser"
      >
        <SliderRow
          label="主色不透明度"
          value={accentAlpha}
          min={20}
          max={100}
          step={5}
          suffix="%"
          onComplete={v => { updateSetting({ 'theme.customAccentAlpha': v }) }}
        />
        <SliderRow
          label="玻璃质感强度"
          value={glassIntensity}
          min={0}
          max={100}
          step={5}
          suffix="%"
          onComplete={v => { updateSetting({ 'theme.glassIntensity': v }) }}
        />
        <Text size={10.5} color={c.label3} style={styles.hint}>
          玻璃强度越高，卡片越通透、高光越明显；所有页面的卡片、导航栏、弹窗都会一起变化。
        </Text>
      </FoldSection>

      <FoldSection
        title="背景"
        desc={bgVideo ? '已设置 · 背景视频（静音循环）' : (builtinBgColor(bgImage) ? `已设置 · ${BUILTIN_BACKGROUNDS.find(b => b.key === bgImage)?.label}` : (bgImage ? `已设置 · 明显程度 ${bgOpacity}%` : '从内置纯色、相册或视频选一种'))}
        icon="album"
      >
        {/* 内置纯色背景 */}
        <Text size={11.5} color={c.label3} style={styles.groupTitle}>内置背景</Text>
        <View style={styles.builtinGrid}>
          {BUILTIN_BACKGROUNDS.map(item => {
            const active = bgImage === item.key
            return (
              <TouchableOpacity
                key={item.key}
                style={[
                  styles.builtinChip,
                  { borderColor: active ? c.accent : c.glassBorderSoft, backgroundColor: active ? c.accentSoft : c.fill },
                ]}
                activeOpacity={0.75}
                onPress={() => { pickBuiltin(item.key) }}
                accessibilityRole="button"
                accessibilityLabel={`使用背景 ${item.label}`}
              >
                <View style={[styles.builtinDot, { backgroundColor: item.color, borderColor: c.glassBorderSoft }]} />
                <Text size={11.5} color={active ? c.accentText : c.label2} style={styles.builtinLabel} numberOfLines={1}>{item.label}</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {!builtinBgColor(bgImage) && bgImage
          ? (
              <View style={styles.bgRow}>
                <Image source={{ uri: toImageUri(bgImage) }} style={styles.bgThumb} resizeMode="cover" />
                <View style={styles.bgText}>
                  <Text size={12} color={c.label} numberOfLines={1}>已设置自定义背景</Text>
                  <Text size={10} color={c.label3} numberOfLines={2}>{bgImage}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.iconBtn, { backgroundColor: c.fill }]}
                  activeOpacity={0.6}
                  onPress={handleRemoveImage}
                >
                  <Icon name="close" size={12} color={c.label2} />
                </TouchableOpacity>
              </View>
            )
          : null}
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: c.accentSoft, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.7}
          onPress={handleAddImage}
        >
          <Icon name="add_folder" size={14} color={c.accentText} />
          <Text size={12.5} color={c.accentText} style={styles.addBtnText}>
            {!builtinBgColor(bgImage) && bgImage ? '重新选择图片（系统文件 / 相册）' : '添加图片（系统文件 / 相册）'}
          </Text>
        </TouchableOpacity>

        {/* 背景视频：与背景图互斥（设视频清图片、设图片清视频） */}
        <Text size={11.5} color={c.label3} style={styles.groupTitle}>背景视频</Text>
        {bgVideo
          ? (
              <View style={styles.bgRow}>
                <View style={[styles.bgThumb, styles.videoThumb, { backgroundColor: c.fill }]}>
                  <Icon name="play" size={14} color={c.label2} />
                </View>
                <View style={styles.bgText}>
                  <Text size={12} color={c.label} numberOfLines={1}>已使用背景视频</Text>
                  <Text size={10} color={c.label3} numberOfLines={2}>{bgVideo}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.iconBtn, { backgroundColor: c.fill }]}
                  activeOpacity={0.6}
                  onPress={handleRemoveVideo}
                >
                  <Icon name="close" size={12} color={c.label2} />
                </TouchableOpacity>
              </View>
            )
          : null}
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.7}
          onPress={pickVideo}
        >
          <Icon name="play" size={14} color={c.label2} />
          <Text size={12.5} color={c.label} style={styles.addBtnText}>{bgVideo ? '重新选择视频' : '选择背景视频'}</Text>
        </TouchableOpacity>
        {showVideoUrl
          ? (
              <View style={styles.urlRow}>
                <View style={[styles.urlInputWrap, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}>
                  <TextInput
                    style={[styles.urlInput, { color: c.label }]}
                    placeholder="粘贴视频直链（http/https）"
                    placeholderTextColor={c.label3}
                    value={videoUrlDraft}
                    onChangeText={setVideoUrlDraft}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onSubmitEditing={applyVideoUrl}
                  />
                </View>
                <TouchableOpacity
                  style={[styles.urlApplyBtn, { backgroundColor: c.accent }]}
                  activeOpacity={0.7}
                  onPress={applyVideoUrl}
                >
                  <Text size={12} color="#fff">确定</Text>
                </TouchableOpacity>
              </View>
            )
          : (
              <TouchableOpacity
                style={[styles.linkBtn, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}
                activeOpacity={0.7}
                onPress={() => { setShowVideoUrl(true) }}
              >
                <Icon name="share" size={13} color={c.label2} />
                <Text size={12.5} color={c.label} style={styles.addBtnText}>使用网络视频链接</Text>
              </TouchableOpacity>
            )}
        {!builtinBgColor(bgImage) && bgImage
          ? (
              <SliderRow
                label="图片明显程度"
                value={bgOpacity}
                min={0}
                max={100}
                step={5}
                suffix="%"
                onComplete={v => { updateSetting({ 'theme.customBgOpacity': v }) }}
              />
            )
          : null}
        {bgHistory.length > 0 ? (
          <>
            <Text size={11.5} color={c.label3} style={styles.groupTitle}>历史记录</Text>
            <BgHistoryList
              items={bgHistory}
              onApply={handleApplyHistory}
              onRename={handleRenameHistory}
              onRemove={handleRemoveHistory}
            />
          </>
        ) : null}
        <Text size={10.5} color={c.label3} style={styles.bgRestartNote}>
          更换背景图片后需要重启应用才会完全生效。
        </Text>
      </FoldSection>

      <TouchableOpacity style={[styles.resetBtn, { borderColor: c.glassBorderSoft }]} activeOpacity={0.7} onPress={handleReset}>
        <Icon name="available_updates" size={12} color={c.label2} />
        <Text size={12} color={c.label2} style={styles.resetText}>恢复默认主题</Text>
      </TouchableOpacity>
    </>
  )
})

const styles = createStyle({
  pickerWrap: {
    position: 'relative',
  },
  pickerMask: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerMaskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pickerMaskText: {
    fontWeight: '700',
  },
  pickerDone: {
    marginTop: 8,
    alignSelf: 'flex-start',
    height: 30,
    paddingHorizontal: 14,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerDoneText: {
    fontWeight: '700',
  },
  preview: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    marginBottom: 4,
    overflow: 'hidden',
  },
  previewBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    height: 3,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  previewTile: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewText: {
    flex: 1,
  },
  previewTitle: {
    fontWeight: '700',
    marginBottom: 2,
  },
  previewChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
  },
  previewChips: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  miniChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9,
  },
  miniGlass: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  groupTitle: {
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingTop: 6,
    paddingBottom: 6,
  },
  builtinGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  builtinChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
  },
  builtinDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  builtinLabel: {
    fontWeight: '600',
  },
  bgRestartNote: {
    lineHeight: 15,
    paddingTop: 8,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 11,
    marginBottom: 4,
  },
  preset: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1A2540',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 2,
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 10,
  },
  hexDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  hexInput: {
    flex: 1,
    height: 32,
    fontSize: 13,
  },
  hexBtn: {
    paddingHorizontal: 12,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hexBtnText: {
    fontWeight: '700',
  },
  hint: {
    lineHeight: 15,
    paddingTop: 4,
    paddingBottom: 4,
  },
  bgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  bgThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  bgText: {
    flex: 1,
  },
  iconBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 11,
    marginBottom: 2,
  },
  addBtnText: {
    fontWeight: '600',
  },
  videoThumb: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 11,
  },
  urlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  urlInputWrap: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  urlInput: {
    flex: 1,
    fontSize: 13,
    padding: 0,
  },
  urlApplyBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  resetText: {
    fontWeight: '600',
  },
})

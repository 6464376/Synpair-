import { memo, useCallback, useState } from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'

import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useParallaxColors } from '@/theme/parallaxColors'
import { toast } from '@/utils/tools'
import { toImageUri } from '@/utils/fs'
import { openImageGallery, openVideoGallery } from '@/utils/nativeModules/utils'
import Text from '@/components/common/Text'
import Input from '@/components/common/Input'
import { Icon } from '@/components/common/Icon'
import BgHistoryList from '@/components/common/BgHistoryList'
import { addBgHistory, makeBgHistoryName, removeBgHistory, renameBgHistory } from '@/utils/bgHistory'

/**
 * 全屏歌词「背景」面板：图片 / 视频 二选一（互斥，只留一个生效）。
 *
 *  - 图片：从相册选一张图铺满全屏歌词页（playDetail.lyricBackgroundImage）。
 *  - 视频：从系统选一段视频（静音循环）或粘贴网络视频直链
 *    （playDetail.lyricBackgroundVideo）。
 *
 * 设置视频时会清空背景图，设置图片时会清空背景视频，避免两套背景同时存在。
 * 仅对全屏歌词页生效，不影响播放详情页。
 */
export default memo(() => {
  const c = useParallaxColors()
  const bgImage = String(useSettingValue('playDetail.lyricBackgroundImage') ?? '')
  const bgImageLandscape = String(useSettingValue('playDetail.lyricBackgroundImageLandscape') ?? '')
  const bgVideo = String(useSettingValue('playDetail.lyricBackgroundVideo') ?? '')
  const bgVideoLandscape = String(useSettingValue('playDetail.lyricBackgroundVideoLandscape') ?? '')
  const bgHistory = useSettingValue('theme.bgHistory') ?? []
  const [picking, setPicking] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [videoMode, setVideoMode] = useState<'portrait' | 'landscape'>('portrait')

  const clearAll = useCallback(() => {
    updateSetting({ 'playDetail.lyricBackgroundImage': '', 'playDetail.lyricBackgroundImageLandscape': '', 'playDetail.lyricBackgroundVideo': '', 'playDetail.lyricBackgroundVideoLandscape': '' })
    toast('已移除全屏歌词背景')
  }, [])

  const saveHistory = useCallback((next: LX.BgHistoryItem[]) => {
    updateSetting({ 'theme.bgHistory': next })
  }, [])

  const handleApplyHistory = useCallback((item: LX.BgHistoryItem) => {
    const isLandscape = videoMode === 'landscape'
    if (item.kind === 'video') {
      updateSetting({
        [isLandscape ? 'playDetail.lyricBackgroundVideoLandscape' : 'playDetail.lyricBackgroundVideo']: item.path,
        [isLandscape ? 'playDetail.lyricBackgroundImageLandscape' : 'playDetail.lyricBackgroundImage']: '',
      })
    } else {
      updateSetting({
        [isLandscape ? 'playDetail.lyricBackgroundImageLandscape' : 'playDetail.lyricBackgroundImage']: item.path,
        [isLandscape ? 'playDetail.lyricBackgroundVideoLandscape' : 'playDetail.lyricBackgroundVideo']: '',
      })
    }
  }, [videoMode])

  const handleRenameHistory = useCallback((item: LX.BgHistoryItem, name: string) => {
    saveHistory(renameBgHistory(bgHistory, item.path, name))
  }, [bgHistory, saveHistory])

  const handleRemoveHistory = useCallback((item: LX.BgHistoryItem) => {
    saveHistory(removeBgHistory(bgHistory, item.path))
  }, [bgHistory, saveHistory])

  const pickImage = useCallback(async() => {
    if (picking) return
    setPicking(true)
    try {
      const isLandscape = videoMode === 'landscape'
      const destName = isLandscape ? 'fullscreen_lyric_bg_landscape.jpg' : 'fullscreen_lyric_bg.jpg'
      const path = await openImageGallery(destName)
      if (!path) {
        toast('选择图片失败，请重试')
        return
      }
      updateSetting({
        [isLandscape ? 'playDetail.lyricBackgroundImageLandscape' : 'playDetail.lyricBackgroundImage']: path,
        [isLandscape ? 'playDetail.lyricBackgroundVideoLandscape' : 'playDetail.lyricBackgroundVideo']: '',
      })
      updateSetting({ 'theme.bgHistory': addBgHistory(bgHistory, { name: makeBgHistoryName(bgHistory, 'image'), path, kind: 'image' }) })
    } catch (err: any) {
      toast(`选择图片失败：${err?.message ?? '请重试'}`)
    } finally {
      setPicking(false)
    }
  }, [picking, videoMode, bgHistory])

  const pickVideo = useCallback(async() => {
    if (picking) return
    setPicking(true)
    try {
      const isLandscape = videoMode === 'landscape'
      const destName = isLandscape ? 'fullscreen_lyric_bg_video_landscape' : 'fullscreen_lyric_bg_video_portrait'
      const path = await openVideoGallery(destName)
      if (!path) {
        toast('选择视频失败，请重试')
        return
      }
      updateSetting({
        [isLandscape ? 'playDetail.lyricBackgroundVideoLandscape' : 'playDetail.lyricBackgroundVideo']: path,
        [isLandscape ? 'playDetail.lyricBackgroundImageLandscape' : 'playDetail.lyricBackgroundImage']: '',
      })
      updateSetting({ 'theme.bgHistory': addBgHistory(bgHistory, { name: makeBgHistoryName(bgHistory, 'video'), path, kind: 'video' }) })
    } catch (err: any) {
      toast(`选择视频失败：${err?.message ?? '请重试'}`)
    } finally {
      setPicking(false)
    }
  }, [picking, videoMode, bgHistory])

  const applyUrl = useCallback(() => {
    const url = urlDraft.trim()
    if (!url) {
      toast('请先粘贴视频链接')
      return
    }
    if (!/^https?:\/\//i.test(url)) {
      toast('请输入 http(s) 开头的视频直链')
      return
    }
    const isLandscape = videoMode === 'landscape'
    updateSetting({
      [isLandscape ? 'playDetail.lyricBackgroundVideoLandscape' : 'playDetail.lyricBackgroundVideo']: url,
      [isLandscape ? 'playDetail.lyricBackgroundImageLandscape' : 'playDetail.lyricBackgroundImage']: '',
    })
    setUrlDraft('')
    setShowUrlInput(false)
  }, [urlDraft, videoMode])

  const hasBackground = !!bgImage || !!bgImageLandscape || !!bgVideo || !!bgVideoLandscape

  return (
    <View style={styles.block}>
      <View style={styles.headRow}>
        <View style={styles.textWrap}>
          <Text size={14.5} color={c.label} style={styles.label}>全屏歌词背景</Text>
          <Text size={11} color={c.label3} style={styles.desc}>图片或视频二选一铺满全屏歌词页，只对全屏歌词生效</Text>
        </View>
      </View>

      {/* 当前已设置的背景预览 + 移除 */}
      {hasBackground ? (
        <View style={styles.bgRow}>
          {(bgImage || bgImageLandscape) ? (
            <Image source={{ uri: toImageUri(bgImage || bgImageLandscape) }} style={styles.thumb} resizeMode="cover" />
          ) : (
            <View style={[styles.thumb, styles.videoThumb, { backgroundColor: c.fill }]}>
              <Icon name="play" size={16} color={c.label2} />
            </View>
          )}
          <View style={styles.bgText}>
            <Text size={12} color={c.label} numberOfLines={1}>
              {(bgImage || bgImageLandscape) ? '已使用自定义背景图' : '已使用背景视频'}
            </Text>
            <Text size={10} color={c.label3} numberOfLines={2}>{bgImage || bgImageLandscape || bgVideo || bgVideoLandscape}</Text>
          </View>
          <TouchableOpacity
            style={[styles.removeBtn, { backgroundColor: c.fill }]}
            activeOpacity={0.6}
            onPress={clearAll}
            accessibilityRole="button"
            accessibilityLabel="移除背景"
          >
            <Icon name="close" size={13} color={c.label2} />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* 横竖屏切换：全屏歌词分横屏/竖屏，图片和视频各自独立设置 */}
      <View style={styles.modeRow}>
        <TouchableOpacity
          style={[styles.modeBtn, videoMode === 'portrait' && { backgroundColor: c.accentSoft, borderColor: c.accent }]}
          activeOpacity={0.7}
          onPress={() => setVideoMode('portrait')}
          accessibilityRole="button"
        >
          <Text size={12} color={videoMode === 'portrait' ? c.accentText : c.label}>竖屏</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeBtn, videoMode === 'landscape' && { backgroundColor: c.accentSoft, borderColor: c.accent }]}
          activeOpacity={0.7}
          onPress={() => setVideoMode('landscape')}
          accessibilityRole="button"
        >
          <Text size={12} color={videoMode === 'landscape' ? c.accentText : c.label}>横屏</Text>
        </TouchableOpacity>
      </View>

      {/* 选择图片 */}
      <TouchableOpacity
        style={[styles.pickBtn, { backgroundColor: c.accentSoft, borderColor: c.glassBorderSoft }]}
        activeOpacity={0.7}
        onPress={pickImage}
        accessibilityRole="button"
      >
        <Icon name="album" size={14} color={c.accentText} />
        <Text size={12.5} color={c.accentText} style={styles.pickBtnText}>
          {videoMode === 'landscape' ? '从相册选择横屏图片' : '从相册选择竖屏图片'}
        </Text>
      </TouchableOpacity>

      {/* 选择视频 */}
      <TouchableOpacity
        style={[styles.pickBtn, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}
        activeOpacity={0.7}
        onPress={pickVideo}
        accessibilityRole="button"
      >
        <Icon name="play" size={14} color={c.label2} />
        <Text size={12.5} color={c.label} style={styles.pickBtnText}>
          {videoMode === 'landscape' ? '从系统选择横屏视频' : '从系统选择竖屏视频'}
        </Text>
      </TouchableOpacity>

      {/* 网络视频链接 */}
      {showUrlInput ? (
        <View style={styles.urlRow}>
          <View style={[styles.urlInputWrap, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}>
            <Input
              placeholder="粘贴视频直链（http/https）"
              placeholderTextColor={c.label3}
              value={urlDraft}
              onChangeText={setUrlDraft}
              clearBtn
            />
          </View>
          <TouchableOpacity
            style={[styles.urlApplyBtn, { backgroundColor: c.accent }]}
            activeOpacity={0.7}
            onPress={applyUrl}
            accessibilityRole="button"
          >
            <Text size={12} color="#fff">确定</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.linkBtn, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.7}
          onPress={() => { setShowUrlInput(true) }}
          accessibilityRole="button"
        >
          <Icon name="share" size={13} color={c.label2} />
          <Text size={12.5} color={c.label} style={styles.pickBtnText}>使用网络视频链接</Text>
        </TouchableOpacity>
      )}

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
    </View>
  )
})

const styles = StyleSheet.create({
  block: {
    paddingVertical: 10,
    gap: 8,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textWrap: {
    flex: 1,
    paddingRight: 8,
    marginBottom: 2,
  },
  label: {
    letterSpacing: 0.1,
  },
  desc: {
    marginTop: 3,
    lineHeight: 15,
  },
  groupTitle: {
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingTop: 6,
    paddingBottom: 2,
  },
  bgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  videoThumb: {
    alignItems: 'center',
    justifyContent: 'center',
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
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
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
  linkBtn: {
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
  urlApplyBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

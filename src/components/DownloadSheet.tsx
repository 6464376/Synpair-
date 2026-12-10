import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Modal, { type ModalType } from '@/components/common/Modal'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import CheckBox from '@/components/common/CheckBox'
import { Chip } from '@/components/common/GlassUI'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSheetSurface } from '@/components/common/MiniSheet'
import { GlassPanel } from '@/components/common/GlassBlur'
import { useWindowSize } from '@/utils/hooks'
import { createStyle, toast } from '@/utils/tools'
import settingState from '@/store/setting/state'
import {
  downloadMusic,
  DOWNLOAD_DIR,
  getSourceLabel,
  type DownloadOptions,
  type DownloadProgress,
  type DownloadResult,
} from '@/core/downloadMusic'

/**
 * 下载面板
 * 两段式：先选「音质 / 是否带封面 / 是否带歌词」，点开始才真正下载；
 * 下载中在这里看得到来源平台、音质、目标目录、进度百分比、已下载 / 总大小、最终文件名。
 */
export interface DownloadSheetType {
  show: (musicInfo: LX.Music.MusicInfo | LX.Download.ListItem) => void
}

type Phase = DownloadProgress['phase']

const PHASE_LABEL: Record<Phase, string> = {
  preparing: '准备中',
  downloading: '下载中',
  verifying: '校验文件',
  done: '下载完成',
  error: '下载失败',
}

const QUALITY_OPTIONS: Array<{ value: LX.Quality, label: string }> = [
  { value: '128k', label: '标准 128k' },
  { value: '320k', label: '高品质 320k' },
  { value: 'flac', label: '无损 FLAC' },
  { value: 'flac24bit', label: 'Hi-Res' },
]

const formatBytes = (bytes: number) => {
  if (!bytes) return '0 KB'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

const idleProgress = (): DownloadProgress => ({
  phase: 'preparing', percent: 0, bytesWritten: 0, totalBytes: 0, message: '准备中',
})

export default forwardRef<DownloadSheetType, {}>((_props, ref) => {
  const c = useParallaxColors()
  const surface = useSheetSurface()
  const windowSize = useWindowSize()
  const modalRef = useRef<ModalType>(null)
  const musicInfoRef = useRef<LX.Music.MusicInfo | LX.Download.ListItem | null>(null)
  const [progress, setProgress] = useState<DownloadProgress>(idleProgress)
  const [result, setResult] = useState<DownloadResult | null>(null)
  const [error, setError] = useState('')
  const [started, setStarted] = useState(false)
  const [quality, setQuality] = useState<LX.Quality>(() => String(settingState.setting['player.playQuality'] ?? '128k') as LX.Quality)
  const [withCover, setWithCover] = useState(true)
  const [withLyric, setWithLyric] = useState(false)

  const maxHeight = Math.round((windowSize.height || 780) * 0.72)

  const run = useCallback((info: LX.Music.MusicInfo | LX.Download.ListItem, options: DownloadOptions) => {
    setResult(null)
    setError('')
    setProgress(idleProgress())
    void downloadMusic(info, options, setProgress).then(res => {
      setResult(res)
      toast(`已保存 ${res.fileName}`)
    }).catch((err: unknown) => {
      setError(err instanceof Error && err.message ? err.message : '请稍后再试')
    })
  }, [])

  useImperativeHandle(ref, () => ({
    show(musicInfo) {
      musicInfoRef.current = musicInfo
      setStarted(false)
      setResult(null)
      setError('')
      setProgress(idleProgress())
      setQuality(String(settingState.setting['player.playQuality'] ?? '128k') as LX.Quality)
      setWithCover(true)
      setWithLyric(false)
      modalRef.current?.setVisible(true)
    },
  }))

  const handleStart = useCallback(() => {
    if (!musicInfoRef.current) return
    setStarted(true)
    run(musicInfoRef.current, { quality, withCover, withLyric })
  }, [quality, withCover, withLyric, run])

  const raw = musicInfoRef.current
  const info = raw ? ('progress' in raw ? raw.metadata.musicInfo : raw) : null
  const meta = info
    ? {
        name: String(info.name ?? '未命名歌曲'),
        singer: String(info.singer ?? '未知歌手'),
        sourceLabel: getSourceLabel(String(info.source ?? '')),
        quality,
      }
    : null

  const percent = progress.percent
  const busy = progress.phase === 'preparing' || progress.phase === 'downloading' || progress.phase === 'verifying'

  return (
    <Modal ref={modalRef} blur={false} bgColor="rgba(20, 30, 55, 0.36)">
      <View style={styles.host} pointerEvents="box-none">
        <View
          style={[styles.sheet, { backgroundColor: surface, borderColor: c.glassBorderSoft, maxHeight }]}
          onStartShouldSetResponder={() => true}
        >
          <GlassPanel />
          <View style={styles.grabberWrap} pointerEvents="none">
            <View style={[styles.grabber, { backgroundColor: c.separatorStrong }]} />
          </View>

          <View style={styles.head}>
            <View style={[styles.headIcon, { backgroundColor: c.accentSoft }]}>
              <Icon name="download-2" size={16} color={c.accentText} />
            </View>
            <View style={styles.headText}>
              <Text size={15} color={c.label} style={styles.title}>下载歌曲</Text>
              <Text size={11} color={c.label3} numberOfLines={1}>
                {started ? '下载进度与来源信息' : '选择音质与附加文件'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: c.fill }]}
              activeOpacity={0.7}
              onPress={() => { modalRef.current?.setVisible(false) }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="close" size={11} color={c.label2} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} bounces={false}>
            {meta
              ? (
                  <View style={[styles.infoCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                    <Text size={15} color={c.label} style={styles.songName} numberOfLines={1}>{meta.name}</Text>
                    <Text size={11.5} color={c.label2} numberOfLines={1} style={styles.singer}>{meta.singer}</Text>
                    <View style={styles.tagRow}>
                      <View style={[styles.tag, { backgroundColor: c.accentSoft }]}>
                        <Text size={10.5} color={c.accentText}>{meta.sourceLabel}</Text>
                      </View>
                      <View style={[styles.tag, { backgroundColor: c.fill }]}>
                        <Text size={10.5} color={c.label2}>{meta.quality}</Text>
                      </View>
                    </View>
                  </View>
                )
              : null}

            {!started
              ? (
                  <>
                    <View style={[styles.optionCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                      <Text size={12} color={c.label} style={styles.optionTitle}>下载音质</Text>
                      <View style={styles.chipWrap}>
                        {QUALITY_OPTIONS.map(item => (
                          <Chip
                            key={item.value}
                            label={item.label}
                            active={quality === item.value}
                            onPress={() => { setQuality(item.value) }}
                          />
                        ))}
                      </View>
                      <Text size={10.5} color={c.label3} style={styles.optionHint}>
                        音源不支持所选档位时会自动降级到可用音质。
                      </Text>

                      <View style={[styles.optionDivider, { backgroundColor: c.separator }]} />
                      <CheckBox check={withCover} label="同时下载专辑封面（同名 .jpg）" onChange={setWithCover} />
                      <CheckBox check={withLyric} label="同时保存歌词（同名 .lrc）" onChange={setWithLyric} />
                    </View>

                    <TouchableOpacity
                      style={[styles.primaryBtn, { backgroundColor: c.accent }]}
                      activeOpacity={0.8}
                      onPress={handleStart}
                    >
                      <Icon name="download-2" size={14} color="#fff" />
                      <Text size={13} color="#fff" style={styles.btnText}>开始下载</Text>
                    </TouchableOpacity>
                    <Text size={10.5} color={c.label3} style={styles.footnote}>
                      {`保存目录 ${DOWNLOAD_DIR}`}
                    </Text>
                  </>
                )
              : (
                  <>
                    <View style={[styles.progressCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                      <View style={styles.progressHead}>
                        <Text size={12.5} color={c.label} style={styles.phaseText}>
                          {PHASE_LABEL[progress.phase]}{progress.message && progress.phase !== 'downloading' ? ` · ${progress.message}` : ''}
                        </Text>
                        <Text size={16} color={progress.phase === 'error' ? '#D9483F' : c.accentText} style={styles.percentText}>
                          {progress.phase === 'error' ? '—' : `${percent}%`}
                        </Text>
                      </View>
                      <View style={[styles.track, { backgroundColor: c.fill }]}>
                        <View
                          style={[
                            styles.fill,
                            { backgroundColor: progress.phase === 'error' ? '#D9483F' : c.accent, width: `${percent}%` },
                          ]}
                        />
                      </View>
                      <View style={styles.sizeRow}>
                        <Text size={10.5} color={c.label3}>
                          已下载 {formatBytes(progress.bytesWritten)}
                        </Text>
                        <Text size={10.5} color={c.label3}>
                          {progress.totalBytes ? `共 ${formatBytes(progress.totalBytes)}` : '大小待获取'}
                        </Text>
                      </View>
                    </View>

                    {result
                      ? (
                          <View style={[styles.doneCard, { backgroundColor: c.accentSoft }]}>
                            <Icon name="checkbox-marked" size={14} color={c.accentText} />
                            <View style={styles.doneText}>
                              <Text size={12} color={c.accentText} numberOfLines={1}>{result.fileName}</Text>
                              <Text size={10} color={c.label2} numberOfLines={2}>{result.path}</Text>
                              <Text size={10} color={c.label3} numberOfLines={1}>
                                {[
                                  result.coverPath ? '含封面' : '',
                                  result.lyricPath ? '含歌词' : '',
                                ].filter(Boolean).join(' · ') || '仅音频'}
                              </Text>
                            </View>
                          </View>
                        )
                      : null}

                    {error
                      ? (
                          <TouchableOpacity
                            style={[styles.retryBtn, { borderColor: c.glassBorderSoft }]}
                            activeOpacity={0.7}
                            onPress={() => { if (musicInfoRef.current) run(musicInfoRef.current, { quality, withCover, withLyric }) }}
                          >
                            <Icon name="available_updates" size={12} color={c.label2} />
                            <Text size={12} color={c.label2} style={styles.retryText}>{`${error} · 点此重试`}</Text>
                          </TouchableOpacity>
                        )
                      : null}

                    <Text size={10.5} color={c.label3} style={styles.footnote}>
                      {`保存目录 ${DOWNLOAD_DIR}`}。下载完成后可在「资料库 → 已下载歌曲」里查看全部记录。
                    </Text>

                    <View style={styles.btnRow}>
                      {result
                        ? (
                            <TouchableOpacity
                              style={[styles.primaryBtn, styles.btnInRow, { backgroundColor: c.accent }]}
                              activeOpacity={0.8}
                              onPress={() => { modalRef.current?.setVisible(false) }}
                            >
                              <Text size={12.5} color="#fff" style={styles.btnText}>完成</Text>
                            </TouchableOpacity>
                          )
                        : null}
                      <TouchableOpacity
                        style={[styles.ghostBtn, { borderColor: c.glassBorderSoft }]}
                        activeOpacity={0.7}
                        onPress={() => { modalRef.current?.setVisible(false) }}
                      >
                        <Text size={12.5} color={c.label2} style={styles.btnText}>{busy ? '后台下载' : '关闭'}</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
            <View style={{ height: 4 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
})

const styles = createStyle({
  host: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  sheet: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#1A2540',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 26,
    elevation: 18,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 7,
    paddingBottom: 1,
  },
  grabber: {
    width: 32,
    height: 4,
    borderRadius: 2,
    opacity: 0.5,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  headIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: {
    flex: 1,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    marginBottom: 10,
  },
  songName: {
    fontWeight: '700',
  },
  singer: {
    marginTop: 3,
  },
  tagRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 9,
  },
  tag: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
  },
  optionCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 4,
  },
  optionTitle: {
    fontWeight: '700',
    marginBottom: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionHint: {
    marginTop: 8,
    lineHeight: 15,
  },
  optionDivider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 10,
    marginBottom: 4,
  },
  progressCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  progressHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  phaseText: {
    fontWeight: '600',
    flex: 1,
  },
  percentText: {
    fontWeight: '800',
  },
  track: {
    height: 7,
    borderRadius: 4,
    marginTop: 10,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
  sizeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  doneCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 14,
    padding: 10,
    marginTop: 10,
  },
  doneText: {
    flex: 1,
    gap: 3,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    marginTop: 10,
  },
  retryText: {
    flex: 1,
  },
  footnote: {
    marginTop: 12,
    lineHeight: 15,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  primaryBtn: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },
  ghostBtn: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnInRow: {
    marginTop: 0,
    height: 36,
    borderRadius: 18,
  },
  btnText: {
    fontWeight: '700',
  },
})

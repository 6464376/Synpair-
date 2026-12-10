import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'
import { Linking, Modal as RNModal, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Modal, { type ModalType } from '@/components/common/Modal'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import Loading from '@/components/common/Loading'
import { WebView } from 'react-native-webview'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSheetSurface } from '@/components/common/MiniSheet'
import { GlassPanel } from '@/components/common/GlassBlur'
import { useWindowSize } from '@/utils/hooks'
import { createStyle, toast } from '@/utils/tools'
import { searchMv, getMvPlayerUrl, getMvSearchPageUrl, type MvInfo } from '@/core/biliMv'

/**
 * MV 一键播放（B 站源）
 * 弹层内列出搜索到的 MV，点选后全屏 WebView 嵌入 bilibili 官方播放器播放。
 * 搜索失败时可降级为浏览器打开 B 站搜索页。
 */
export interface MvSheetType {
  show: (name: string, singer?: string) => void
}

type Phase = 'loading' | 'list' | 'error'

export default forwardRef<MvSheetType, {}>((_props, ref) => {
  const c = useParallaxColors()
  const surface = useSheetSurface()
  const windowSize = useWindowSize()
  const modalRef = useRef<ModalType>(null)
  const keywordRef = useRef({ name: '', singer: '' })
  const [phase, setPhase] = useState<Phase>('loading')
  const [list, setList] = useState<MvInfo[]>([])
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState<MvInfo | null>(null)

  const maxHeight = Math.round((windowSize.height || 780) * 0.68)

  const search = useCallback((name: string, singer?: string) => {
    setPhase('loading')
    setList([])
    setError('')
    void searchMv(name, singer).then(results => {
      if (!results.length) {
        setPhase('error')
        setError('没有找到相关 MV')
        return
      }
      setList(results)
      setPhase('list')
    }).catch((err: unknown) => {
      console.log('mv search failed:', err instanceof Error ? err.message : err)
      setPhase('error')
      setError(err instanceof Error && err.message ? err.message : '搜索失败')
    })
  }, [])

  useImperativeHandle(ref, () => ({
    show(name, singer) {
      keywordRef.current = { name, singer: singer ?? '' }
      setPlaying(null)
      modalRef.current?.setVisible(true)
      search(name, singer)
    },
  }))

  const openInBrowser = useCallback(() => {
    const keyword = `${keywordRef.current.name} ${keywordRef.current.singer}`.trim()
    void Linking.openURL(getMvSearchPageUrl(keyword)).catch(() => { toast('无法打开浏览器') })
    modalRef.current?.setVisible(false)
  }, [])

  return (
    <>
      <Modal ref={modalRef} blur={false} bgColor="rgba(20, 30, 55, 0.36)">
        <View style={styles.host} pointerEvents="box-none">
          <View style={[styles.sheet, { backgroundColor: surface, borderColor: c.glassBorderSoft, maxHeight }]} onStartShouldSetResponder={() => true}>
            <GlassPanel />
            <View style={styles.grabberWrap} pointerEvents="none">
              <View style={[styles.grabber, { backgroundColor: c.separatorStrong }]} />
            </View>

            <View style={styles.head}>
              <View style={[styles.headIcon, { backgroundColor: c.accentSoft }]}>
                <Icon name="play-outline" size={16} color={c.accentText} />
              </View>
              <View style={styles.headText}>
                <Text size={15} color={c.label} style={styles.title}>MV 播放</Text>
                <Text size={11} color={c.label3} numberOfLines={1}>
                  {`${keywordRef.current.name}${keywordRef.current.singer ? ` · ${keywordRef.current.singer}` : ''}`}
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

            {
              phase == 'loading'
                ? (
                    <View style={styles.centerWrap}>
                      <Loading />
                      <Text size={12} color={c.label3} style={styles.centerText}>正在搜索 B 站 MV…</Text>
                    </View>
                  )
                : phase == 'error'
                  ? (
                      <View style={styles.centerWrap}>
                        <Text size={12.5} color={c.label2} style={styles.centerText}>{`搜索失败：${error}`}</Text>
                        <TouchableOpacity
                          style={[styles.retryBtn, { backgroundColor: c.accentSoft }]}
                          activeOpacity={0.7}
                          onPress={() => { search(keywordRef.current.name, keywordRef.current.singer) }}
                        >
                          <Text size={12.5} color={c.accentText} style={styles.retryText}>重试</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.retryBtn, { backgroundColor: c.fill }]}
                          activeOpacity={0.7}
                          onPress={openInBrowser}
                        >
                          <Text size={12.5} color={c.label2} style={styles.retryText}>用浏览器搜索</Text>
                        </TouchableOpacity>
                      </View>
                    )
                  : (
                      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} bounces={false}>
                        {list.map(item => (
                          <TouchableOpacity
                            key={item.bvid}
                            style={[styles.item, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
                            activeOpacity={0.7}
                            onPress={() => { setPlaying(item) }}
                          >
                            <Image url={item.pic} style={styles.itemPic} />
                            <View style={styles.itemText}>
                              <Text size={13} color={c.label} numberOfLines={2} style={styles.itemTitle}>{item.title}</Text>
                              <Text size={11} color={c.label3} numberOfLines={1} style={styles.itemAuthor}>{item.author}</Text>
                            </View>
                            <View style={[styles.durationTag, { backgroundColor: c.fill }]}>
                              <Text size={10} color={c.label2}>{item.duration}</Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                        <Text size={10.5} color={c.label3} style={styles.footnote}>视频由 B 站官方播放器播放，点击画面可全屏</Text>
                      </ScrollView>
                    )
            }
          </View>
        </View>
      </Modal>

      <RNModal
        visible={!!playing}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => { setPlaying(null) }}
      >
        <View style={styles.playerHost}>
          <View style={styles.playerHead}>
            <Text size={13} color="#EDEDF2" numberOfLines={1} style={styles.playerTitle}>{playing?.title ?? ''}</Text>
            <TouchableOpacity
              style={styles.playerClose}
              activeOpacity={0.7}
              onPress={() => { setPlaying(null) }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="close" size={13} color="#EDEDF2" />
            </TouchableOpacity>
          </View>
          {playing
            ? (
                <WebView
                  source={{ uri: getMvPlayerUrl(playing.bvid) }}
                  style={styles.webview}
                  allowsFullscreenVideo
                  mediaPlaybackRequiresUserAction={false}
                />
              )
            : null}
        </View>
      </RNModal>
    </>
  )
})

const styles = createStyle({
  host: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingBottom: 20,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: {
    flex: 1,
  },
  title: {
    fontWeight: '700',
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerWrap: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 10,
  },
  centerText: {
    marginTop: 4,
  },
  retryBtn: {
    height: 34,
    paddingHorizontal: 18,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontWeight: '600',
  },
  body: {
    paddingHorizontal: 14,
    paddingTop: 4,
    gap: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  itemPic: {
    width: 96,
    height: 60,
    borderRadius: 8,
    backgroundColor: 'rgba(127,127,127,0.15)',
  },
  itemText: {
    flex: 1,
  },
  itemTitle: {
    fontWeight: '600',
    lineHeight: 17,
  },
  itemAuthor: {
    marginTop: 4,
  },
  durationTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  footnote: {
    textAlign: 'center',
    paddingTop: 6,
  },
  playerHost: {
    flex: 1,
    backgroundColor: '#0B0B10',
  },
  playerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 44,
    paddingBottom: 10,
    paddingHorizontal: 16,
    gap: 12,
  },
  playerTitle: {
    flex: 1,
    fontWeight: '600',
  },
  playerClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  webview: {
    flex: 1,
  },
})

import { memo, useCallback, useRef } from 'react'
import { Image, Linking, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { clipboardWriteText, createStyle, toast } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import { useUserApiList } from '@/store/userApi'
import { useParallaxColors } from '@/theme/parallaxColors'
import apiSourceInfo from '@/utils/musicSdk/api-source-info'
import { PANEL_GROUPS, type PanelId, type PanelMeta } from './panels'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'

const APP_VERSION = process.versions.app
const CONTACT_EMAIL = '1974522740@qq.com'

/**
 * 记住滚动位置：从分类详情返回时（Home 会被卸载重建），
 * 恢复到离开前的位置，而不是弹回顶部
 */
let savedScrollY = 0

/** 右侧动态值：桌面歌词开关 */
const DesktopLyricValue = memo(() => {
  const enable = useSettingValue('desktopLyric.enable')
  const c = useParallaxColors()
  return <Text style={styles.cardValue} size={12} color={c.label2}>{enable ? '已开启' : '已关闭'}</Text>
})

/** 右侧动态值：开屏开关 */
const SplashValue = memo(() => {
  const enable = useSettingValue('common.showSplashSlogan')
  const c = useParallaxColors()
  return <Text style={styles.cardValue} size={12} color={c.label2}>{enable ? '已开启' : '已关闭'}</Text>
})

const ValueSlot = memo(({ id }: { id: PanelId }) => {
  switch (id) {
    case 'desktop_lyric': return <DesktopLyricValue />
    case 'splash': return <SplashValue />
    default: return null
  }
})

const Card = memo(({ meta, onPress }: { meta: PanelMeta, onPress: (id: PanelId) => void }) => {
  const c = useParallaxColors()
  const handlePress = useCallback(() => { onPress(meta.id) }, [meta.id, onPress])
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.6} onPress={handlePress}>
      <View style={{ ...styles.tile, backgroundColor: meta.color }}>
        {
          meta.badge
            ? <Text style={styles.badge} size={12.5} color="#fff">{meta.badge}</Text>
            : <Icon name={meta.icon!} size={21} color="#fff" />
        }
      </View>
      <View style={styles.cardTextWrap}>
        <Text style={styles.cardTitle} size={15} color={c.label} numberOfLines={1}>{meta.title}</Text>
        <Text style={styles.cardDesc} size={11.5} color={c.label2} numberOfLines={1}>{meta.desc}</Text>
      </View>
      <ValueSlot id={meta.id} />
      <Icon name="chevron-right" size={14} color={c.chevron} style={styles.chevron} />
    </TouchableOpacity>
  )
})

export default memo(({ onOpen }: { onOpen: (id: PanelId) => void }) => {
  const bottomScrollPadding = useBottomScrollPadding()
  const c = useParallaxColors()
  const apiSource = useSettingValue('common.apiSource')
  const userApiList = useUserApiList()
  const sourceName = apiSourceInfo.find(s => s.id == apiSource)?.name
    ?? userApiList.find(s => s.id === apiSource)?.name
    ?? '未选择'

  const scrollRef = useRef<ScrollView>(null)
  const restoredRef = useRef(false)

  const openMail = useCallback(() => {
    Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch(() => {
      clipboardWriteText(CONTACT_EMAIL)
      toast('没有找到邮件应用，邮箱已复制')
    })
  }, [])

  const copyMail = useCallback(() => {
    clipboardWriteText(CONTACT_EMAIL)
    toast('邮箱已复制')
  }, [])

  const handleScroll = useCallback((y: number) => {
    savedScrollY = y
    reportScroll(y)
  }, [])

  const handleContentSizeChange = useCallback(() => {
    if (restoredRef.current) return
    restoredRef.current = true
    if (savedScrollY <= 0) return
    // 等一帧，确保内容已经完成布局再定位
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: savedScrollY, animated: false })
    })
  }, [])

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: bottomScrollPadding }]}
      keyboardShouldPersistTaps="always"
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={32}
      onScroll={e => { handleScroll(e.nativeEvent.contentOffset.y) }}
      onContentSizeChange={handleContentSizeChange}
    >
      {/* 应用信息卡 */}
      <TouchableOpacity
        style={{ ...styles.appCard, backgroundColor: c.glassCard, borderColor: c.glassBorderSoft, shadowColor: c.glassShadow }}
        activeOpacity={0.65}
        onPress={() => { onOpen('source_manage') }}
      >
        <View pointerEvents="none" style={{ ...styles.cardHighlight, backgroundColor: c.glassHighlight }} />
        <Image source={require('@/resources/images/app_icon.png')} style={styles.appIcon} resizeMode="contain" />
        <View style={styles.appInfo}>
          <Text style={styles.appName} size={17} color={c.label} numberOfLines={1}>Synpair</Text>
          <Text style={styles.appVer} size={11.5} color={c.label2} numberOfLines={1}>{APP_VERSION ? `v${APP_VERSION}` : ''}</Text>
        </View>
        <View style={styles.appRight}>
          <Text style={styles.appRightLabel} size={10.5} color={c.label3}>当前音源</Text>
          <Text style={styles.appRightValue} size={12.5} color={c.label2} numberOfLines={1}>{sourceName}</Text>
        </View>
        <Icon name="chevron-right" size={13} color={c.chevron} />
      </TouchableOpacity>

      {PANEL_GROUPS.map((group) => (
        <View key={group.title} style={styles.group}>
          <Text style={styles.groupTitle} size={11} color={c.label3}>{group.title}</Text>
          <View style={{ ...styles.groupCard, backgroundColor: c.glassCard, borderColor: c.glassBorderSoft, shadowColor: c.glassShadow }}>
            <View pointerEvents="none" style={{ ...styles.cardHighlight, backgroundColor: c.glassHighlight }} />
            {group.items.map((item, index) => (
              <View key={item.id}>
                {index > 0 ? <View style={{ ...styles.rowDivider, backgroundColor: c.separator }} /> : null}
                <Card meta={item} onPress={onOpen} />
              </View>
            ))}
          </View>
        </View>
      ))}

      <View style={styles.footer}>
        <View style={styles.footerBrand}>
          <Image source={require('@/resources/images/app_icon.png')} style={styles.footerIcon} resizeMode="contain" />
          <Text size={14} color={c.label2} style={styles.footerName}>Synpair</Text>
        </View>
        <Text size={11.5} color={c.label3} style={styles.footerSub}>与你一起听{APP_VERSION ? ` · v${APP_VERSION}` : ''}</Text>
        <TouchableOpacity
          style={{ ...styles.mailBtn, backgroundColor: c.accentSoft, borderColor: 'transparent' }}
          activeOpacity={0.6}
          onPress={openMail}
          onLongPress={copyMail}
        >
          <Icon name="comment" size={14} color={c.accentText} />
          <Text size={13} color={c.accentText} style={styles.mailText}>{CONTACT_EMAIL}</Text>
        </TouchableOpacity>
        <Text size={10.5} color={c.label3}>点按写邮件 · 长按复制</Text>
      </View>
    </ScrollView>
  )
})

const styles = createStyle({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 15,
    paddingTop: 4,
  },
  appCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 6,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.30,
    shadowRadius: 12,
    overflow: 'hidden',
  },
  cardHighlight: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: StyleSheet.hairlineWidth * 1.6,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  appIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    marginRight: 12,
  },
  appInfo: {
    flex: 1,
  },
  appName: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  appVer: {
    marginTop: 3,
  },
  appRight: {
    alignItems: 'flex-end',
    marginRight: 6,
    maxWidth: 110,
  },
  appRightLabel: {
  },
  appRightValue: {
    marginTop: 2,
    fontWeight: '600',
  },
  group: {
    marginTop: 20,
  },
  groupTitle: {
    fontWeight: '700',
    letterSpacing: 1.4,
    paddingLeft: 8,
    paddingBottom: 8,
  },
  groupCard: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.30,
    shadowRadius: 12,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 66,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  tile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  badge: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  cardTextWrap: {
    flex: 1,
    paddingRight: 8,
  },
  cardTitle: {
    fontWeight: '600',
  },
  cardDesc: {
    marginTop: 2,
  },
  cardValue: {
    marginRight: 4,
  },
  chevron: {
    marginLeft: 2,
  },
  footer: {
    alignItems: 'center',
    marginTop: 28,
    gap: 6,
  },
  footerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
  },
  footerName: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  footerSub: {
    letterSpacing: 0.3,
  },
  mailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
  },
  mailText: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
})

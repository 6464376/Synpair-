import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Modal, { type ModalType } from './Modal'
import Text from './Text'
import { Icon } from './Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useTheme } from '@/store/theme/hook'
import { useWindowSize } from '@/utils/hooks'
import { createStyle } from '@/utils/tools'
import { closeMiniSheet, getMiniSheetState, subscribeMiniSheet, type MiniSheetItem } from '@/core/miniSheet'
import { GlassFrost } from './GlassBlur'

export type { MiniSheetItem }

/** 面板底色：和 AppDialog / 设置卡统一，一层半透明玻璃（暗色是深紫灰） */
export const useSheetSurface = () => {
  const theme = useTheme()
  return theme.isDark ? 'rgba(42, 33, 48, 0.82)' : 'rgba(255, 250, 253, 0.80)'
}

interface Props {
  visible: boolean
  title?: string
  subtitle?: string
  items: ReadonlyArray<MiniSheetItem>
  onSelect: (item: MiniSheetItem) => void
  onHide: () => void
}

/**
 * 迷你底部面板（小于半屏）
 * 结构：拖拽条 + 标题/副标题 + 动作列表（超高时内部滚动）
 */
const MiniSheet = ({ visible, title, subtitle, items, onSelect, onHide }: Props) => {
  const c = useParallaxColors()
  const surface = useSheetSurface()
  const windowSize = useWindowSize()
  const modalRef = useRef<ModalType>(null)

  useEffect(() => {
    modalRef.current?.setVisible(visible)
  }, [visible])

  // 永远小于半屏：内容多了就在面板里滚动
  const maxHeight = Math.max(220, Math.round((windowSize.height || 780) * 0.46))

  const handlePress = useCallback((item: MiniSheetItem) => {
    if (item.disabled) return
    onSelect(item)
    onHide()
  }, [onSelect, onHide])

  return (
    // blur=false：底部抽屉式面板不做全屏毛玻璃虚化，背后的列表内容保持清晰可见
    // （之前叠了 BlurView + 深色遮罩，点「···」菜单时整页歌单都糊掉，看不到上下文）。
    <Modal ref={modalRef} bgColor="rgba(18, 14, 26, 0.28)" blur={false} onHide={onHide}>
      <View style={styles.host} pointerEvents="box-none">
        <View
          style={[styles.sheet, { backgroundColor: surface, borderColor: c.glassBorderSoft, maxHeight }]}
          onStartShouldSetResponder={() => true}
        >
          {/* 毛玻璃雾层：和 Dock / 设置卡同一套玻璃质感，跟着「模糊强度」变厚变薄 */}
          <GlassFrost />
          <View style={styles.grabberWrap} pointerEvents="none">
            <View style={[styles.grabber, { backgroundColor: c.separatorStrong }]} />
          </View>
          <View style={styles.head}>
            <View style={styles.headText}>
              {title ? <Text size={16} color={c.label} style={styles.title} numberOfLines={1}>{title}</Text> : null}
              {subtitle ? <Text size={11.5} color={c.label3} style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: c.fill }]}
              activeOpacity={0.7}
              onPress={onHide}
              accessibilityRole="button"
              accessibilityLabel="关闭"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="close" size={12} color={c.label2} />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {items.map((item, index) => {
              const color = item.disabled
                ? c.label3
                : item.danger
                  ? c.red
                  : item.active
                    ? c.accentText
                    : c.label
              return (
                <TouchableOpacity
                  key={item.key}
                  activeOpacity={0.6}
                  disabled={item.disabled}
                  onPress={() => { handlePress(item) }}
                  style={[
                    styles.row,
                    index === items.length - 1 ? null : { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.separator },
                    item.disabled ? styles.rowDisabled : null,
                  ]}
                >
                  {item.icon
                    ? <View style={[styles.iconWrap, { backgroundColor: item.danger ? 'rgba(250,35,59,0.12)' : c.accentSoft }]}>
                      <Icon name={item.icon} size={14} color={item.danger ? c.red : c.accentText} />
                    </View>
                    : null}
                  <Text size={14.5} color={color} style={styles.rowText} numberOfLines={1}>{item.label}</Text>
                  {item.active ? <Icon name="checkbox-marked" size={14} color={c.accentText} /> : null}
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

export default MiniSheet

/** 全局迷你面板宿主：挂在 Home 根部，任何地方调用 showMiniSheet 都能弹出来 */
export const MiniSheetHost = () => {
  const [state, setState] = useState(getMiniSheetState)

  useEffect(() => {
    return subscribeMiniSheet(() => { setState(getMiniSheetState()) })
  }, [])

  const handleHide = useCallback(() => {
    closeMiniSheet('')
  }, [])

  const handleSelect = useCallback((item: MiniSheetItem) => {
    closeMiniSheet(item.key)
  }, [])

  return (
    <MiniSheet
      visible={state.visible}
      title={state.options.title}
      subtitle={state.options.subtitle}
      items={state.options.items}
      onSelect={handleSelect}
      onHide={handleHide}
    />
  )
}

const styles = createStyle({
  host: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  sheet: {
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#1A2540',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 30,
    elevation: 18,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 9,
    paddingBottom: 3,
  },
  grabber: {
    width: 34,
    height: 4,
    borderRadius: 2,
    opacity: 0.5,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 20,
    paddingRight: 14,
    paddingTop: 6,
    paddingBottom: 8,
  },
  headText: {
    flex: 1,
    paddingRight: 10,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  subtitle: {
    marginTop: 3,
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    flexGrow: 0,
    flexShrink: 1,
  },
  listContent: {
    paddingHorizontal: 8,
    paddingBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  rowDisabled: {
    opacity: 0.42,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    fontWeight: '600',
  },
})

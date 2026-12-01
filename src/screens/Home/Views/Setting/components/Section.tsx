import { Children, memo } from 'react'
import { StyleSheet, View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { useParallaxColors } from '@/theme/parallaxColors'
import Text from '@/components/common/Text'
import InsetContext from '@/components/common/InsetContext'
import { GlassFrost } from '@/components/common/GlassBlur'


interface Props {
  /** 卡片上方的分组标题，传空字符串则不显示 */
  title: string
  children: React.ReactNode | React.ReactNode[]
}

/**
 * 设置页的分组卡片（不再折叠）
 *
 * 之前「点标题收起/展开」的交互被整体去掉了：
 *  - 折叠态只剩一行标题，很空、很丑；
 *  - 展开后又因为层级全靠折叠来区分，反而显得乱。
 * 现在改成「固定展开 + 纯标签标题」：每个分组就是一个稳定的玻璃卡，
 * 标题是不可点的纯文字标签（左侧小色条做视觉锚点），内容永远铺开，
 * 靠卡片之间的留白和标题的字号/字重来分层，不再需要任何收起动作。
 */
export default memo(({ title, children }: Props) => {
  const c = useParallaxColors()

  const items = Children.toArray(children)
  const body = (
    <View
      style={[
        styles.card,
        {
          backgroundColor: c.glassCard,
          borderColor: c.glassBorder,
          shadowColor: c.glassShadow,
        },
      ]}
    >
      <View pointerEvents="none" style={[styles.innerBorder, { borderColor: c.glassBorderInner }]} />
      {/* 磨砂雾层：厚度跟随「模糊强度」，卡片也能看出滑块的效果 */}
      <GlassFrost />
      <View pointerEvents="none" style={[styles.highlight, { backgroundColor: c.glassHighlight }]} />
      <InsetContext.Provider value={true}>
        {items.map((child, index) => (
          <View key={index}>
            {index > 0 ? <View style={{ ...styles.divider, backgroundColor: c.separator }} /> : null}
            {child}
          </View>
        ))}
      </InsetContext.Provider>
    </View>
  )

  if (!title) return <View style={styles.container}>{body}</View>

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <View style={[styles.headBar, { backgroundColor: c.accent }]} />
        <Text style={{ ...styles.title, color: c.label }} size={15}>{title}</Text>
      </View>
      {body}
    </View>
  )
})


const styles = createStyle({
  container: {
    marginBottom: 18,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 8,
    paddingRight: 6,
    paddingTop: 4,
    paddingBottom: 9,
  },
  headBar: {
    width: 4,
    height: 16,
    borderRadius: 2,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 16,
    paddingTop: 4,
    paddingBottom: 4,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
  },
  innerBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: StyleSheet.hairlineWidth * 1.6,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    // 右端顶到卡片边缘，只做左侧内缩
    marginRight: -16,
    opacity: 0.55,
  },
})

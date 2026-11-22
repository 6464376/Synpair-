import { Children, memo } from 'react'
import { StyleSheet, View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import Text from '@/components/common/Text'
import InsetContext from '@/components/common/InsetContext'


interface Props {
  /** 卡片上方的分组小标题，传空字符串则不显示 */
  title: string
  children: React.ReactNode | React.ReactNode[]
}

export default memo(({ title, children }: Props) => {
  const theme = useTheme()
  const c = useParallaxColors()

  const items = Children.toArray(children)

  return (
    <View style={styles.container}>
      {title ? <Text style={{ ...styles.title, color: theme['c-font-label'] }} size={11.5}>{title}</Text> : null}
      {/* 只用发丝边框定形，不加底色阴影，背景渐变直接透上来 */}
      <View style={{ ...styles.card, backgroundColor: c.glassCard, borderColor: c.glassBorder }}>
        <InsetContext.Provider value={true}>
          {items.map((child, index) => (
            <View key={index}>
              {index > 0 ? <View style={{ ...styles.divider, backgroundColor: c.separator }} /> : null}
              {child}
            </View>
          ))}
        </InsetContext.Provider>
      </View>
    </View>
  )
})


const styles = createStyle({
  container: {
    marginBottom: 18,
  },
  title: {
    fontWeight: '700',
    letterSpacing: 1.2,
    paddingLeft: 8,
    paddingBottom: 8,
    paddingTop: 4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 16,
    paddingTop: 4,
    paddingBottom: 4,
    overflow: 'hidden',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    // 右端顶到卡片边缘，只做左侧内缩
    marginRight: -16,
    opacity: 0.55,
  },
})

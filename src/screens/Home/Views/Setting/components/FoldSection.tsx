import { memo, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'

/**
 * 设置页折叠分组：默认收起，点开才渲染内容。
 * 用于把「设备音质 / 平台检测 / 调色盘 / 背景图」这类进阶项收起来，
 * 避免一进页面就是一大坨控件。
 */
export default memo(({ title, desc, icon, children, defaultOpen = false }: {
  title: string
  desc: string
  icon: string
  children: React.ReactNode
  defaultOpen?: boolean
}) => {
  const c = useParallaxColors()
  const [open, setOpen] = useState(defaultOpen)

  return (
    <View style={styles.wrap}>
      <TouchableOpacity
        style={[styles.head, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
        activeOpacity={0.65}
        onPress={() => { setOpen(v => !v) }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
          <Icon name={icon} size={15} color={c.accentText} />
        </View>
        <View style={styles.text}>
          <Text size={14} color={c.label} style={styles.title}>{title}</Text>
          <Text size={10.5} color={c.label3} numberOfLines={1}>{desc}</Text>
        </View>
        <Icon
          name="chevron-right"
          size={14}
          color={c.label3}
          style={open ? styles.chevronOpen : undefined}
        />
      </TouchableOpacity>
      {open
        ? <View style={styles.body}>{children}</View>
        : null}
    </View>
  )
})

const styles = createStyle({
  wrap: {
    marginTop: 12,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
  },
  title: {
    fontWeight: '700',
    marginBottom: 2,
  },
  chevronOpen: {
    transform: [{ rotate: '90deg' }],
  },
  body: {
    paddingTop: 8,
  },
})

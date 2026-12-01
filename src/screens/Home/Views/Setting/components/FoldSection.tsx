import { memo } from 'react'
import { View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'

/**
 * 设置页「子分组」标题（不再折叠）
 *
 * 之前这里是「默认收起、点开才渲染」的折叠头，展开态和收起态来回切很乱。
 * 现在改成纯展示型的小标题 + 说明：内容永远平铺在下面，
 * 用一条左侧色块 / 图标做视觉锚点，把进阶项和普通项在视觉上分开即可，
 * 不再需要收起动作。
 */
export default memo(({ title, desc, icon, dot, children }: {
  title: string
  desc: string
  icon?: string
  /** 传入颜色时用色块代替图标（主题配色用） */
  dot?: string
  children: React.ReactNode
}) => {
  const c = useParallaxColors()

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: dot ?? c.accentSoft }]}>
          {dot
            ? <View style={styles.dotInner} />
            : <Icon name={icon ?? 'setting'} size={15} color={c.accentText} />}
        </View>
        <View style={styles.text}>
          <Text size={14} color={c.label} style={styles.title}>{title}</Text>
          <Text size={10.5} color={c.label3} numberOfLines={1}>{desc}</Text>
        </View>
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  )
})

const styles = createStyle({
  wrap: {
    marginTop: 14,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 2,
    paddingBottom: 8,
  },
  icon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.88)',
  },
  text: {
    flex: 1,
  },
  title: {
    fontWeight: '700',
    marginBottom: 2,
  },
  body: {},
})

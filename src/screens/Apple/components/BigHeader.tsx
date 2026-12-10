import { View } from 'react-native'

import { useStatusbarHeight } from '@/store/common/hook'
import Text from '@/components/common/Text'
import { useAppleColors, AM_FONT, AM_SPACE } from '../tokens'

interface Props {
  title: string
  /** 副标题（可选，标题下方一行灰色说明） */
  subtitle?: string
}

/**
 * Apple Music 大标题：超大字号、左对齐、带状态栏 padding。
 * 页面内容滚动时由外层传入 scrollY 做收起动画（见 ListenNow）。
 */
export default ({ title, subtitle }: Props) => {
  const c = useAppleColors()
  const statusBarHeight = useStatusbarHeight()

  return (
    <View style={{ paddingTop: statusBarHeight + 10, paddingHorizontal: AM_SPACE.page, paddingBottom: subtitle ? 14 : 18 }}>
      <Text size={AM_FONT.title} color={c.label} style={{ fontWeight: '900', letterSpacing: 0.3 }}>{title}</Text>
      {subtitle
        ? <Text size={AM_FONT.subhead} color={c.secondary} style={{ marginTop: 4 }}>{subtitle}</Text>
        : null}
    </View>
  )
}

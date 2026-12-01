import { memo } from 'react'

import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import SourcePanel from './SourcePanel'

/**
 * 「音源与音质」总面板
 *
 * 收敛后的结构只有两层：
 *  1. 音源列表 + 音质档位（每天真正要碰的，常驻）；
 *  2. 「检测全部」已经并入音源列表底部，不再单独占一个「检测」板块。
 */
export default memo(({ onOpenSourceCheck }: { onOpenSourceCheck: () => void }) => {
  const c = useParallaxColors()
  return (
    <>
      <SourcePanel />

      <Text size={10.5} color={c.label3} style={styles.footnote}>
        音质跟随当前输出设备自动选择最高可用档位：插上有线耳机或连上蓝牙后会自动提升，不需要手动切换。
      </Text>
    </>
  )
})

const styles = createStyle({
  footnote: {
    paddingHorizontal: 4,
    paddingTop: 10,
    lineHeight: 15,
  },
})

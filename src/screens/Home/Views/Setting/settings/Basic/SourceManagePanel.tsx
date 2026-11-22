import { memo } from 'react'

import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import FoldSection from '../../components/FoldSection'
import SourcePanel from './SourcePanel'
import DeviceQuality from '../Player/DeviceQuality'
import SourcePlatforms from '../Player/SourcePlatforms'

/**
 * 「音源与音质」总面板
 *
 * 以前把音源脚本、音质档位、平台可用性、设备音质四块内容一次全铺开，
 * 一屏塞不下，标题 / 副标题 / 卡片层层叠叠，看起来非常复杂。
 * 现在按「常用 → 进阶」分层：
 *  - 音源信息（列表 + 音质档位）常驻，这是每天真正要用的；
 *  - 设备音质、平台可用性收进折叠卡，默认不展开，需要时再点开。
 */

export default memo(() => {
  const c = useParallaxColors()
  return (
    <>
      {/* 音源信息放最前面，同时也是这个页面的主体 */}
      <SourcePanel />

      {/* 设备音质放在音源信息后面；默认收起，点开才读取 / 展示设备能力 */}
      <FoldSection
        title="设备音质"
        desc="采样率 · 输出设备 · 音质档位兼容性"
        icon="leaderboard"
      >
        <DeviceQuality hideHeader />
      </FoldSection>

      <FoldSection
        title="平台支持与可用性"
        desc="已导入音源覆盖的平台 · 连通实测（需手动检测）"
        icon="available_updates"
      >
        <SourcePlatforms hideHeader />
      </FoldSection>

      <Text size={10.5} color={c.label3} style={styles.footnote}>
        折叠项默认收起，点开后才会读取设备信息或发起平台检测；检测按钮在展开后的标题右侧。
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

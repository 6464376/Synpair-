import { View } from 'react-native'

import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useIsAppleStyle } from '@/store/uiStyle'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { scaleSizeH } from '@/utils/pixelRatio'
import { HEADER_HEIGHT } from '@/config/constant'

const Header = () => {
  const theme = useTheme()
  const id = useNavActiveId()
  const t = useI18n()
  const statusBarHeight = useStatusbarHeight()
  const isApple = useIsAppleStyle()

  return (
    <>
      <StatusBar />
      <View style={{
        ...styles.container,
        height: scaleSizeH(HEADER_HEIGHT) + statusBarHeight + 12,
        paddingTop: statusBarHeight + 2,
        paddingBottom: 8,
      }}>
        <Text style={[styles.title, isApple ? styles.titleApple : null, { color: theme['c-font'] }]} size={isApple ? 34 : 27}>{t(id)}</Text>
      </View>
    </>
  )
}

export default Header


const styles = createStyle({
  container: {
    paddingLeft: 18,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  title: {
    flex: 1,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  titleApple: {
    fontWeight: '900',
    letterSpacing: 0.4,
  },
})

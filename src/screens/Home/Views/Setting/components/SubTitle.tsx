import { memo, useContext } from 'react'

import { View } from 'react-native'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import InsetContext from '@/components/common/InsetContext'

export default memo(({ title, children }: {
  title: string
  children: React.ReactNode | React.ReactNode[]
}) => {
  const inCard = useContext(InsetContext)
  const theme = useTheme()

  return (
    <View style={inCard ? styles.containerInCard : styles.container}>
      <Text
        style={inCard ? { ...styles.titleInCard, color: theme['c-font-label'] } : styles.title}
        size={inCard ? 12 : 15}
      >
        {title}
      </Text>
      {children}
    </View>
  )
})


const styles = createStyle({
  container: {
    paddingLeft: 16,
    paddingRight: 16,
    marginBottom: 16,
  },
  title: {
    marginLeft: 0,
    marginTop: 10,
    marginBottom: 10,
    // lineHeight: 16,
  },
  // 卡片内：缩进由卡片统一提供，这里只控制上下节奏
  containerInCard: {
    marginBottom: 2,
  },
  titleInCard: {
    marginTop: 14,
    marginBottom: 2,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
})

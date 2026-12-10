import { useRef } from 'react'
import { ScrollView, View } from 'react-native'

import NavList from './NavList'
import Main, { type MainType } from '../Main'
import { createStyle } from '@/utils/tools'
import { BorderWidths } from '@/theme'
import { useTheme } from '@/store/theme/hook'
import { useWindowSize } from '@/utils/hooks'

/**
 * 横屏 / 平板设置页。
 *
 * 旧版右侧 ScrollView 没有 flex:1、内容区 flex:0，宽屏下内容既不撑满也不
 * 居中，侧栏固定 22% 在平板上又过宽，看起来像是「左边一条、右边一大片空」。
 * 现在：侧栏固定像素宽并夹住上下限，内容区限宽居中，横屏手机高度吃紧时
 * 再收一档内边距。
 */
const styles = createStyle({
  container: {
    flex: 1,
    flexDirection: 'row',
  },
  nav: {
    height: '100%',
    width: 168,
    minWidth: 124,
    maxWidth: '24%',
    borderRightWidth: BorderWidths.normal,
  },
  navCompact: {
    width: 124,
    minWidth: 108,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  scrollContentCompact: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  main: {
    width: '100%',
    maxWidth: 720,
  },
})

export default () => {
  const theme = useTheme()
  const { height } = useWindowSize()
  const compact = height < 520
  const mainRef = useRef<MainType>(null)

  return (
    <View style={styles.container}>
      <View style={[styles.nav, compact ? styles.navCompact : null, { borderRightColor: theme['c-border-background'] }]}>
        <NavList onChangeId={(id) => { mainRef.current?.setActiveId(id) }} />
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, compact ? styles.scrollContentCompact : null]}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.main}>
          <Main ref={mainRef} />
        </View>
      </ScrollView>
    </View>
  )
}

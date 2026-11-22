import Content from './Content'
import PlayerBar from '@/components/player/PlayerBar'
import BottomDock from '@/components/common/BottomDock'
import { View } from 'react-native'

export default () => {
  return (
    <>
      <Content />
      {/* 底部留出 Dock 导航高度，避免播放条被 Dock 覆盖 */}
      <View style={{ paddingBottom: 78 }}>
        <PlayerBar isHome />
      </View>
      <BottomDock />
    </>
  )
}

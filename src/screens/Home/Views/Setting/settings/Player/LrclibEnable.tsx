import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'
import { memo } from 'react'
import { View } from 'react-native'
import { useSettingValue } from '@/store/setting/hook'

import CheckBoxItem from '../../components/CheckBoxItem'
import { Note } from '../../components/Controls'

export default memo(() => {
  const lrclibEnable = useSettingValue('player.lrclibEnable')
  const toggle = (enable: boolean) => {
    updateSetting({ 'player.lrclibEnable': enable })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={lrclibEnable} onChange={toggle} label="LRCLIB 歌词兜底" />
      <Note>各音源与跨平台匹配都找不到歌词时，自动从免费的 LRCLIB 歌词库按「歌名 + 歌手」匹配同步歌词，本地歌曲同样生效。</Note>
    </View>
  )
})


const styles = createStyle({
  content: {
    marginTop: 5,
  },
})

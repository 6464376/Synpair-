import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'
import { memo } from 'react'
import { View } from 'react-native'
import { useSettingValue } from '@/store/setting/hook'

import CheckBoxItem from '../../components/CheckBoxItem'

export default memo(() => {
  const isLyricWordByWord = useSettingValue('player.isLyricWordByWord')
  const toggle = (enable: boolean) => {
    updateSetting({ 'player.isLyricWordByWord': enable })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isLyricWordByWord} onChange={toggle} label="卡拉OK逐字歌词" />
    </View>
  )
})


const styles = createStyle({
  content: {
    marginTop: 5,
  },
})

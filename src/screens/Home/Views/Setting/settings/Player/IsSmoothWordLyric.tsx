import { memo } from 'react'
import { View } from 'react-native'

import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import CheckBoxItem from '../../components/CheckBoxItem'

export default memo(() => {
  const enabled = useSettingValue('player.isSmoothWordLyric')
  return (
    <View style={styles.content}>
      <CheckBoxItem
        check={enabled}
        onChange={next => { updateSetting({ 'player.isSmoothWordLyric': next }) }}
        label="平滑逐字歌词"
      />
    </View>
  )
})

const styles = createStyle({
  content: { marginTop: 5 },
})

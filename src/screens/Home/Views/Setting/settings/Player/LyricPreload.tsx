import { memo } from 'react'
import { View } from 'react-native'

import CheckBoxItem from '../../components/CheckBoxItem'
import { Chips, Note } from '../../components/Controls'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'

/**
 * 歌词预加载：开关 + 预加载多少首。
 * 数量越大，连续切歌时歌词越不容易空白，但会多消耗一点流量。
 */
const COUNT_OPTIONS = [1, 2, 3, 5, 8, 10].map(n => ({ value: String(n), label: `${n} 首` }))

export default memo(() => {
  const enable = useSettingValue('player.lyricPreloadEnable') ?? true
  const count = useSettingValue('player.lyricPreloadCount') ?? 3

  return (
    <View>
      <CheckBoxItem
        check={enable}
        onChange={next => { updateSetting({ 'player.lyricPreloadEnable': next }) }}
        label="提前加载后续歌曲的歌词"
      />
      {enable
        ? (
            <Chips
              options={COUNT_OPTIONS}
              value={String(count)}
              onChange={value => { updateSetting({ 'player.lyricPreloadCount': Number(value) }) }}
            />
          )
        : null}
      <Note>切歌后按顺序把后面几首的歌词提前存好，下一首歌词就能立刻显示。请求串行执行，不会和当前播放抢网络。</Note>
    </View>
  )
})

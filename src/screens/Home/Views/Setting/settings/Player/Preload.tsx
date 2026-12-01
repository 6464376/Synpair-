import { memo } from 'react'
import { View } from 'react-native'

import CheckBoxItem from '../../components/CheckBoxItem'
import { Chips, Note } from '../../components/Controls'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'

/**
 * 预加载（歌词 + 音频）
 *
 * 以前这里只有「歌词预加载」，但切歌真正卡的是取播放地址：
 * 音源脚本要现场请求、解析、失败还要换源，1~3 秒就耗在这。
 * 所以这里拆成两件事，分别可开关、可设数量：
 *  - 歌词预加载：把后续几首的歌词存好，歌词不空白；
 *  - 歌曲预加载：把后续几首的播放地址提前解析进缓存，切歌几乎秒开。
 */

const LYRIC_COUNT_OPTIONS = [1, 2, 3, 5, 8, 10].map(n => ({ value: String(n), label: `${n} 首` }))
const MUSIC_COUNT_OPTIONS = [1, 2, 3, 4, 6].map(n => ({ value: String(n), label: `${n} 首` }))

export default memo(() => {
  const lyricEnable = useSettingValue('player.lyricPreloadEnable') ?? true
  const lyricCount = useSettingValue('player.lyricPreloadCount') ?? 3
  const musicEnable = useSettingValue('player.musicPreloadEnable') ?? true
  const musicCount = useSettingValue('player.musicPreloadCount') ?? 2

  return (
    <View>
      <CheckBoxItem
        check={lyricEnable}
        onChange={next => { updateSetting({ 'player.lyricPreloadEnable': next }) }}
        label="提前加载后续歌曲的歌词"
      />
      {lyricEnable
        ? (
            <Chips
              options={LYRIC_COUNT_OPTIONS}
              value={String(lyricCount)}
              onChange={value => { updateSetting({ 'player.lyricPreloadCount': Number(value) }) }}
            />
          )
        : null}

      <CheckBoxItem
        check={musicEnable}
        onChange={next => { updateSetting({ 'player.musicPreloadEnable': next }) }}
        label="提前解析后续歌曲的播放地址"
      />
      {musicEnable
        ? (
            <Chips
              options={MUSIC_COUNT_OPTIONS}
              value={String(musicCount)}
              onChange={value => { updateSetting({ 'player.musicPreloadCount': Number(value) }) }}
            />
          )
        : null}

      <Note>
        两项都按顺序串行执行，不会和当前播放抢网络。歌词预加载让歌词秒出；
        音频预加载把后面几首的播放地址先解析好存进缓存，按「下一首」时不用再等音源现场取流。
        数量越大越省等待，但也更耗流量。
      </Note>
    </View>
  )
})

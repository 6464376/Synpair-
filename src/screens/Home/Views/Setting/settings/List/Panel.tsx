import { memo, useCallback } from 'react'
import { View } from 'react-native'

import Section from '../../components/Section'
import { Block, Chips, Note } from '../../components/Controls'
import Text from '@/components/common/Text'
import CheckBox from '@/components/common/CheckBox'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'

const LOCATION_OPTIONS = [
  { value: 'top', label: '添加到顶部' },
  { value: 'bottom', label: '添加到底部' },
]

export default memo(() => {
  const c = useParallaxColors()
  const isClickPlayList = useSettingValue('list.isClickPlayList')
  const isShowAlbumName = useSettingValue('list.isShowAlbumName')
  const isShowInterval = useSettingValue('list.isShowInterval')
  const addLocation = useSettingValue('list.addMusicLocationType')

  const handleClickPlay = useCallback((next: boolean) => {
    updateSetting({ 'list.isClickPlayList': next })
  }, [])
  const handleAlbumName = useCallback((next: boolean) => {
    updateSetting({ 'list.isShowAlbumName': next })
  }, [])
  const handleInterval = useCallback((next: boolean) => {
    updateSetting({ 'list.isShowInterval': next })
  }, [])
  const handleLocation = useCallback((value: string) => {
    updateSetting({ 'list.addMusicLocationType': value as LX.AddMusicLocationType })
  }, [])

  return (
    <>
      <Section title="交互">
        <CheckBox check={isClickPlayList} label="点击整行直接播放" onChange={handleClickPlay} />
        <Block style={styles.block}>
          <Text size={11.5} color={c.label2} style={styles.label}>收藏歌曲时的插入位置</Text>
          <Chips
            options={LOCATION_OPTIONS}
            value={String(addLocation ?? 'top')}
            onChange={handleLocation}
            style={styles.chips}
          />
          <Note>只影响后续新加入的歌，已有歌曲顺序不变。</Note>
        </Block>
      </Section>

      <Section title="显示">
        <CheckBox check={isShowAlbumName} label="在歌曲下方显示专辑名" onChange={handleAlbumName} />
        <CheckBox check={isShowInterval} label="显示歌曲之间的分隔线" onChange={handleInterval} />
      </Section>
    </>
  )
})

const styles = createStyle({
  block: {
    paddingTop: 8,
    paddingBottom: 12,
  },
  label: {
    marginBottom: 0,
  },
  chips: {
    paddingTop: 8,
    paddingBottom: 4,
  },
})

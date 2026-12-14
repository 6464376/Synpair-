import { memo } from 'react'

import { Block, Chips, Note, SliderRow } from '../../components/Controls'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'

const FILE_NAME_OPTIONS = [
  { value: '歌名 - 歌手', label: '歌名 - 歌手' },
  { value: '歌手 - 歌名', label: '歌手 - 歌名' },
  { value: '歌名', label: '歌名' },
]

/**
 * 下载设置：并发数 + 文件命名。
 */
export default memo(() => {
  const concurrent = Number(useSettingValue('download.concurrentCount') ?? 3)
  const fileName = useSettingValue('download.fileName')

  return (
    <>
      <Block>
        <SliderRow
          label="同时下载的歌曲数"
          value={concurrent}
          min={1}
          max={5}
          step={1}
          suffix=" 首"
          onComplete={v => { updateSetting({ 'download.concurrentCount': Math.round(v) }) }}
        />
        <Note>批量下载时最多同时下几首；数字越大越快，越小越省流量、越稳。</Note>
      </Block>
      <Block>
        <Chips
          options={FILE_NAME_OPTIONS}
          value={String(fileName ?? '歌名 - 歌手')}
          onChange={v => { updateSetting({ 'download.fileName': v as LX.AppSetting['download.fileName'] }) }}
        />
        <Note>下载到手机里的音频文件名格式。</Note>
      </Block>
    </>
  )
})

import { useLrcPlay } from '@/plugins/lyric'
import { useIsPlay, useStatusText } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'


export default ({ autoUpdate }: { autoUpdate: boolean }) => {
  const { text } = useLrcPlay(autoUpdate)
  const statusText = useStatusText()
  const isPlay = useIsPlay()
  const theme = useTheme()
  // console.log('render status')

  const status = isPlay ? text : statusText

  return <Text numberOfLines={1} size={12} color={theme['c-500']}>{status}</Text>
}

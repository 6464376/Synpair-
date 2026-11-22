// import { useLrcPlay } from '@/plugins/lyric'
import { useStatusText } from '@/store/player/hook'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'


export default ({ align = 'center' }: { align?: 'left' | 'center' } = {}) => {
  const c = useParallaxColors()
  // const { text } = useLrcPlay()
  const statusText = useStatusText()
  // console.log('render status')

  // const status = playerStatus.isPlay ? text : playerStatus.statusText

  return <Text style={[styles.text, { textAlign: align }]} numberOfLines={1} size={11.5} color={c.label3}>{statusText}</Text>
}

const styles = createStyle({
  text: {
    textAlign: 'center',
  },
})

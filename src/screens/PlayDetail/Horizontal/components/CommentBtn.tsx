import Btn from './Btn'
import { showCommentSheet } from '@/core/commentSheet'


export default () => {
  const handleShowCommentScreen = () => {
    showCommentSheet()
  }

  return <Btn icon="comment" onPress={handleShowCommentScreen} />
}

import { getTrackDetail } from './musicInfo'
import { buildCoverUrl } from './utils'

export default {
  async getPic(songInfo) {
    const detail = await getTrackDetail(songInfo.songmid)
    return buildCoverUrl(detail.track && detail.track.album && detail.track.album.url_cover)
  },
}

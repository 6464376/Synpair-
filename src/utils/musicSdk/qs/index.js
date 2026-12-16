import mg from '../mg'
import musicSearch from './musicSearch'
import leaderboard from './leaderboard'
import {
  getMusicUrl,
  getLyric,
  getPic,
  getMusicDetailPageUrl,
} from './musicDetail'

/**
 * 汽水音乐（qs）音源：官方直连取流 + CENC 本地解密（1:1 移植自 lx-x）。
 * 搜索走火山引擎聚合搜索（免登录），取流走 seo_track / video/url 官方接口，
 * 加密档在本地用 spade_a -> AES-128-CTR 逐样本解密后返回 file://。
 */

/**
 * 汽水没有歌单/评论接口，从 mg 借一份结构、再把入口方法替换成 reject，
 * 这样 musicSdk 各源的结构保持一致，界面不会因为缺方法而崩。
 */
const unsupported = name => (..._args) => Promise.reject(new Error(`汽水暂不支持${name}`))

const qs = {
  musicSearch,

  /**
   * 能力声明：哪些功能汽水真的没有。
   * 排行榜 / 歌单 / 热搜 / 评论 的 store 会读这张表，
   * 没能力就不把汽水放进对应的音源页签，避免出现「点进去空白」。
   */
  caps: {
    search: true,
    leaderboard: true,
    songlist: false,
    hotSearch: false,
    comment: false,
  },

  leaderboard,

  songList: {
    ...mg.songList,
    search: unsupported('歌单'),
    getTags: unsupported('歌单'),
    getList: unsupported('歌单'),
    getListDetail: unsupported('歌单'),
    getListDetailInfo: unsupported('歌单'),
  },

  hotSearch: {
    ...mg.hotSearch,
    getList: () => Promise.resolve({ source: 'qs', list: [] }),
  },

  comment: {
    ...mg.comment,
    getComment: unsupported('评论'),
    getHotComment: unsupported('评论'),
  },

  getMusicUrl,
  getLyric,
  getPic,
  getMusicDetailPageUrl,
}

export default qs

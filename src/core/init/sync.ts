import { connectServer } from '@/plugins/sync'
import { updateSetting } from '@/core/common'
import { getSyncHost } from '@/plugins/sync/data'

/**
 * 启动时恢复 LX Music 原版的局域网数据同步连接。
 *
 * 设置里现在有两套同步并存：
 * - 数据同步（本文件）：sync.enable，启动按历史地址自动重连服务端；
 * - 歌单同步（core/playlistSync）：GitHub 仓库，由 autoCheckPlaylists 单独调度。
 * 两者互不影响，不要为了后者把 sync.enable 强制关掉。
 */
export default async(setting: LX.AppSetting) => {
  if (!setting['sync.enable']) return

  const host = await getSyncHost()
  if (!host) {
    updateSetting({ 'sync.enable': false })
    return
  }
  void connectServer(host)
}

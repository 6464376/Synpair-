/**
 * Synpair：旧的「自建同步服务器 + Synpair 账号」体系已下线，
 * 设置里的账号登录/注册、服务地址、验证码入口都已移除，
 * 歌单同步改由 GitHub 仓库接管（core/playlistSync）。
 *
 * 这里不再启动旧连接，并顺手把历史遗留的 sync.enable 关掉，
 * 避免每次启动都去连一台可能已经不存在、或已经没人维护的服务器。
 */
import { updateSetting } from '@/core/common'

export default async(setting: LX.AppSetting) => {
  if (!setting['sync.enable']) return
  updateSetting({ 'sync.enable': false })
}

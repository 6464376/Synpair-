import { memo, useCallback, useEffect, useState } from 'react'

import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { toast } from '@/utils/tools'
import { getUserLists, getListMusics } from '@/utils/listManage'
import { subscribeSyncNow } from '@/core/settingPanel'
import {
  isBound,
  loadGitHubConfig,
  runSync,
} from '@/core/playlistSync'
import SyncContentDialog, { type SyncSelection, type SyncTarget } from '@/screens/Home/Views/Setting/settings/Sync/SyncContentDialog'

/**
 * 全局「立即同步」弹窗宿主（挂在 Home 根部）
 *
 * 资料库里的「歌单同步」不再跳设置页，而是直接触发这里的同步内容选择弹窗。
 * 弹窗自己加载歌单列表、执行同步，与设置页里的 GitHub 面板解耦——
 * 这样点一下就能弹出来，没有「先切到设置页 → 再打开面板 → 再弹窗」的卡顿。
 */
export default memo(() => {
  const [open, setOpen] = useState(false)
  const [lists, setLists] = useState<SyncTarget[]>([])
  const [busy, setBusy] = useState(false)
  const selected = useSettingValue('sync.githubPlaylistIds')
  const includeData = useSettingValue('sync.githubIncludeData')

  // 打开弹窗时加载一次歌单列表（供勾选）
  useEffect(() => {
    if (!open) return
    void getUserLists().then(async userLists => {
      const rows = await Promise.all(userLists.map(async list => ({
        id: list.id,
        name: list.name,
        count: (await getListMusics(list.id)).length,
      })))
      setLists(rows)
    })
  }, [open])

  // 订阅跨页触发：资料库点「歌单同步」→ requestSyncNow() → 这里打开弹窗
  useEffect(() => subscribeSyncNow(() => { setOpen(true) }), [])

  const handleConfirm = useCallback(async(selection: SyncSelection) => {
    if (busy) return
    setBusy(true)
    try {
      const config = await loadGitHubConfig()
      if (!isBound(config)) {
        toast('还没有绑定 GitHub 仓库，请先到「设置 → 歌单同步」绑定', 'long')
        return
      }
      updateSetting({ 'sync.githubPlaylistIds': selection.ids })
      updateSetting({ 'sync.githubIncludeData': selection.includeData })
      const result = await runSync(selection.choice)
      if (result) {
        toast(`同步完成：${result.summary.playlists} 个歌单 · ${result.summary.tracks} 首`)
      }
    } catch (err: any) {
      toast(`同步失败：${err?.message ?? '请稍后重试'}`, 'long')
    } finally {
      setBusy(false)
    }
  }, [busy])

  return (
    <SyncContentDialog
      visible={open}
      lists={lists}
      selected={Array.isArray(selected) ? selected : []}
      includeData={!!includeData}
      onClose={() => { setOpen(false) }}
      onConfirm={handleConfirm}
    />
  )
})

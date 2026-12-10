import { memo } from 'react'

import Section from '../../components/Section'
import DataSyncPanel from './DataSyncPanel'
import GitHubPanel from './GitHubPanel'

/**
 * 同步设置（横屏「数据同步」标签页 / 竖屏入口共用）。
 *
 * 两套同步并存，互不干扰：
 * - 数据同步：LX Music 原版的局域网服务端同步（歌单、不喜欢列表、设置）。
 * - 歌单同步：绑定自己的 GitHub 仓库，把歌单导出 / 导入到仓库文件。
 */
export default memo(() => {
  return (
    <>
      <DataSyncPanel />
      <Section title="歌单同步">
        <GitHubPanel />
      </Section>
    </>
  )
})

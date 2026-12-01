import { memo } from 'react'

import Section from '../../components/Section'
import GitHubPanel from './GitHubPanel'

/**
 * 歌单同步：原来的「Synpair 同步账号 + 自建服务器地址」整套体系已下线，
 * 改为绑定用户自己的 GitHub 仓库（token + owner/repo + 文件路径）。
 */
export default memo(() => {
  return (
    <Section title="歌单同步">
      <GitHubPanel />
    </Section>
  )
})

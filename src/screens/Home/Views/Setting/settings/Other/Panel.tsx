import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { View } from 'react-native'

import Section from '../../components/Section'
import { ActionRow, Block, Note } from '../../components/Controls'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { toast } from '@/utils/tools'
import { getLogEntries } from '@/utils/log'
import { state, useRuleNum } from '@/store/dislikeList'
import { overwirteDislikeInfo } from '@/core/dislikeList'
import DislikeEditModal, { type DislikeEditModalType } from './DislikeEditModal'

export default memo(({ onOpenLog }: { onOpenLog: () => void }) => {
  const c = useParallaxColors()
  const ruleNum = useRuleNum()
  const dislikeRef = useRef<DislikeEditModalType>(null)
  const [logCount, setLogCount] = useState(0)

  useEffect(() => {
    let alive = true
    void getLogEntries().then(list => {
      if (alive) setLogCount(list.length)
    })
    return () => { alive = false }
  }, [])

  const handleOpenDislike = useCallback(() => {
    dislikeRef.current?.show(state.dislikeInfo.rules)
  }, [])

  const handleSaveDislike = useCallback(async(rules: string) => {
    if (state.dislikeInfo.rules.trim() === rules.trim()) return
    await overwirteDislikeInfo(rules)
    toast('已保存')
  }, [])

  return (
    <>
      <Section title="内容偏好">
        <ActionRow
          label="不喜欢规则"
          desc={ruleNum ? `已启用 ${ruleNum} 条，命中的歌曲会被跳过` : '还没有规则，可手动添加'}
          onPress={handleOpenDislike}
        />
      </Section>

      <Section title="运行日志">
        <ActionRow
          label="查看运行日志"
          desc="音源取流 · 页面异常 · 卡顿与帧率"
          value={logCount ? `${logCount} 条` : '暂无'}
          onPress={onOpenLog}
        />
        <Block>
          <View>
            <Note>
              每 7 天自动导出一份文本到 Download/Synpair/logs，日志页里也可以单条复制、整体复制或立即导出。
            </Note>
            <Text size={10} color={c.label3} style={{ marginTop: 6 }}>
              日志只保存在本机，清空后无法恢复。
            </Text>
          </View>
        </Block>
      </Section>

      <DislikeEditModal ref={dislikeRef} onSave={handleSaveDislike} />
    </>
  )
})

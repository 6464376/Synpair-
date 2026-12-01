import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { View } from 'react-native'

import Section from '../../components/Section'
import { ActionRow, Block, Note } from '../../components/Controls'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { toast } from '@/utils/tools'
import { getLogEntries } from '@/utils/log'
import { runSelfCheck, type SelfCheckResult } from '@/core/selfCheck'

export default memo(({ onOpenLog }: { onOpenLog: () => void }) => {
  const c = useParallaxColors()
  const [logCount, setLogCount] = useState(0)
  const [checking, setChecking] = useState(false)
  const [checkResult, setCheckResult] = useState<SelfCheckResult | null>(null)

  useEffect(() => {
    let alive = true
    void getLogEntries().then(list => {
      if (alive) setLogCount(list.length)
    })
    return () => { alive = false }
  }, [])

  /** 统一自检：平时只能靠用户踩到才知道的问题，这里主动查一遍并写进日志 */
  const handleSelfCheck = useCallback(async() => {
    if (checking) return
    setChecking(true)
    try {
      const result = await runSelfCheck()
      setCheckResult(result)
      void getLogEntries().then(list => { setLogCount(list.length) })
      if (result.errorCount) toast(`自检完成：${result.errorCount} 个异常，已写入日志`)
      else if (result.warnCount) toast(`自检完成：${result.warnCount} 项需要留意`)
      else toast('自检完成：一切正常')
    } catch (err: any) {
      toast(`自检失败：${err?.message ?? '请重试'}`)
    } finally {
      setChecking(false)
    }
  }, [checking])

  return (
    <>
      <Section title="日志与自检">
        <ActionRow
          label={checking ? '正在自检…' : '运行整体自检'}
          desc="设置项 · 音源脚本 · 存储权限 · 网络 · 播放器 · 近期错误，一次查完并写入日志"
          value={checkResult
            ? (checkResult.errorCount
                ? `${checkResult.errorCount} 异常`
                : checkResult.warnCount ? `${checkResult.warnCount} 提醒` : '全部正常')
            : (checking ? '检测中' : '未运行')}
          disabled={checking}
          onPress={handleSelfCheck}
        />
        <ActionRow
          label="查看运行日志"
          desc="只看问题：软件 · 音源 · 功能失败"
          value={logCount ? `${logCount} 条` : '暂无'}
          onPress={onOpenLog}
        />
        <Block>
          <View>
            <Note>
              自检会主动探测那些「只有踩到才会知道」的问题（设置项缺失、脚本没加载、导出目录没权限、背景图被删、网络不通…），
              结论直接写进运行日志，日志页可以一键复制或导出。
            </Note>
            {checkResult
              ? (
                  <Text size={10.5} color={c.label3} style={{ marginTop: 6 }}>
                    {`上次自检：正常 ${checkResult.okCount} · 提醒 ${checkResult.warnCount} · 异常 ${checkResult.errorCount} · ${checkResult.duration}ms`}
                  </Text>
                )
              : null}
            <Text size={10} color={c.label3} style={{ marginTop: 6 }}>
              日志只保存在本机，清空后无法恢复。
            </Text>
          </View>
        </Block>
      </Section>
    </>
  )
})


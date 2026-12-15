import { memo, useEffect, useState } from 'react'
import { View } from 'react-native'

import Section from '../components/Section'
import { Block, Note, SoftButton } from '../components/Controls'
import { useI18n } from '@/lang'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useVersionDownloadProgressUpdated, useVersionInfo } from '@/store/version/hook'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { sizeFormate } from '@/utils'
import { checkUpdate, showModal } from '@/core/version'

const currentVer = process.versions.app

/**
 * 软件更新（新卡片风格）
 * 顶上一句当前状态，下面列出最新版 / 当前版，下载时显示进度条。
 */
export default memo(() => {
  const t = useI18n()
  const c = useParallaxColors()
  const versionInfo = useVersionInfo()
  const progress = useVersionDownloadProgressUpdated()
  const [title, setTitle] = useState('')
  const [tip, setTip] = useState('')

  useEffect(() => {
    if (versionInfo.isLatest) {
      setTitle(t('version_tip_latest'))
      setTip('')
    } else if (versionInfo.isUnknown) {
      setTitle(t('version_title_unknown'))
      setTip(t('version_tip_unknown'))
    } else {
      switch (versionInfo.status) {
        case 'downloading':
          setTitle(t('version_title_new'))
          setTip(t('version_btn_downloading', {
            total: sizeFormate(progress.total),
            current: sizeFormate(progress.current),
            progress: progress.total ? (progress.current / progress.total * 100).toFixed(2) : '0',
          }))
          break
        case 'downloaded':
          setTitle(t('version_title_update'))
          setTip('')
          break
        case 'checking':
          setTitle(t('version_title_checking'))
          setTip('')
          break
        case 'error':
          setTitle(t('version_title_failed'))
          setTip(t('version_tip_failed'))
          break
        default:
          setTitle(t('version_title_new'))
          setTip('')
          break
      }
    }
  }, [t, versionInfo, progress])

  return (
    <>
      <Section title="版本状态">
        <Block>
          <Text size={15} color={c.label} style={styles.title}>{title}</Text>
          <Text size={12} color={c.label2} style={styles.line}>
            {t('version_label_latest_ver')}{versionInfo.newVersion?.version ?? '—'}
          </Text>
          <Text size={12} color={c.label2} style={styles.line}>
            {t('version_label_current_ver')}{currentVer}
          </Text>
          {tip ? <Text size={11} color={c.label3} style={styles.line}>{tip}</Text> : null}
          {versionInfo.status === 'downloading' && progress.total > 0
            ? (
                <View style={styles.progressBlock}>
                  <View style={[styles.progressTrack, { backgroundColor: c.fill }]}>
                    <View style={[styles.progressFill, {
                      width: `${Math.min(100, Math.round(progress.current / progress.total * 100))}%`,
                      backgroundColor: c.accent,
                    }]} />
                  </View>
                  <Text size={11} color={c.label3} style={styles.progressLabel}>
                    {`${(progress.current / progress.total * 100).toFixed(1)}% · ${sizeFormate(progress.current)} / ${sizeFormate(progress.total)}`}
                  </Text>
                </View>
              )
            : null}
        </Block>
      </Section>
      <Block>
        <SoftButton
          label={versionInfo.status === 'checking' ? '检查中…' : '检查更新'}
          icon="available_updates"
          onPress={() => {
            void checkUpdate({ silent: true }).then(() => { showModal() })
          }}
        />
        <Note>更新包需手动安装；检查更新会请求项目地址获取最新版本信息。</Note>
      </Block>
    </>
  )
})

const styles = createStyle({
  title: {
    fontWeight: '700',
    marginBottom: 6,
  },
  line: {
    marginBottom: 4,
    lineHeight: 18,
  },
  progressBlock: {
    marginTop: 6,
    marginBottom: 2,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressLabel: {
    marginTop: 5,
  },
})

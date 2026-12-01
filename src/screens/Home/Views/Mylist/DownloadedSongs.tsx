import { useCallback, useEffect, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { GlassCard, IconTile } from '@/components/common/GlassUI'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle, toast } from '@/utils/tools'
import { showAppDialog } from '@/core/appDialog'
import { unlink, existsFile } from '@/utils/fs'
import {
  getDownloadRecords,
  subscribeDownloadRecords,
  removeDownloadRecord,
  clearDownloadRecords,
  type DownloadRecord,
} from '@/core/downloadRecords'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'
import { openFolder, openFile } from '@/utils/nativeModules/utils'
import { DOWNLOAD_DIR } from '@/core/downloadMusic'

/** 已下载歌曲：软件内可见的下载清单 */
const formatBytes = (bytes: number) => {
  if (!bytes) return '0 KB'
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

const formatDate = (ts: number) => {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const RecordRow = ({ item, onRemove, onOpenFile }: { item: DownloadRecord, onRemove: (item: DownloadRecord) => void, onOpenFile: (item: DownloadRecord) => void }) => {
  const c = useParallaxColors()
  return (
    <View style={styles.row}>
      <IconTile icon="download-2" color="#FFE8C5" iconColor="#AE7116" size={34} />
      <View style={styles.rowText}>
        <Text size={14.5} color={c.label} style={styles.name} numberOfLines={1}>{item.name}</Text>
        <Text size={11} color={c.label2} numberOfLines={1} style={styles.singer}>{item.singer || '未知歌手'}</Text>
        <Text size={10} color={c.label3} numberOfLines={1} style={styles.meta}>
          {`${item.sourceLabel} · ${item.quality} · ${formatBytes(item.bytes)} · ${formatDate(item.createdAt)}`}
        </Text>
        <Text size={9.5} color={c.label3} numberOfLines={1} style={styles.fileName}>{item.fileName}</Text>
      </View>
      <TouchableOpacity
        style={[styles.openBtn, { backgroundColor: c.accentSoft, borderColor: c.accent }]}
        activeOpacity={0.6}
        onPress={() => { onOpenFile(item) }}
        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
        accessibilityLabel={`打开 ${item.name} 的文件`}
      >
        <Icon name="play-outline" size={13} color={c.accentText} />
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.removeBtn, { backgroundColor: c.fill }]}
        activeOpacity={0.6}
        onPress={() => { onRemove(item) }}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel={`删除 ${item.name}`}
      >
        <Icon name="close" size={12} color={c.label2} />
      </TouchableOpacity>
    </View>
  )
}

export default ({ onBack }: { onBack: () => void }) => {
  const c = useParallaxColors()
  const bottomScrollPadding = useBottomScrollPadding()
  const [records, setRecords] = useState<DownloadRecord[]>(getDownloadRecords)

  useEffect(() => subscribeDownloadRecords(() => { setRecords([...getDownloadRecords()]) }), [])

  const handleRemove = useCallback((item: DownloadRecord) => {
    void showAppDialog({
      title: '移除下载记录',
      message: `「${item.name}」会从列表里移除，是否同时删除手机里的音频文件？`,
      actions: [
        { key: 'record', text: '只移除记录', kind: 'neutral' },
        { key: 'file', text: '同时删除文件', kind: 'confirm' },
      ],
    }).then(async key => {
      if (key === 'file') {
        try {
          if (await existsFile(item.path)) await unlink(item.path)
        } catch {
          toast('文件删除失败，可能已被移动')
        }
      }
      removeDownloadRecord(item.id)
      toast('已移除')
    })
  }, [])

  const handleClear = useCallback(() => {
    if (!records.length) return
    void showAppDialog({
      title: '清空下载记录',
      message: '只清空软件里的记录，手机里的音频文件不会被删除。',
      actions: [
        { key: 'cancel', text: '取消', kind: 'neutral' },
        { key: 'ok', text: '清空', kind: 'confirm' },
      ],
    }).then(key => {
      if (key === 'ok') {
        clearDownloadRecords()
        toast('已清空下载记录')
      }
    })
  }, [records.length])

  // 直接用系统文件管理器打开下载目录，方便用户找到歌曲文件
  const handleOpenDir = useCallback(() => {
    void openFolder(DOWNLOAD_DIR).then(ok => {
      if (!ok) toast('无法打开文件管理器')
    })
  }, [])

  // 用系统默认播放器/文件管理器打开单个下载的音频文件
  const handleOpenFile = useCallback((item: DownloadRecord) => {
    void openFile(item.path).then(ok => {
      if (!ok) toast('无法打开这个文件，可能已被移动或删除')
    })
  }, [])

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <TouchableOpacity
          style={[styles.roundBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.6}
          onPress={onBack}
          accessibilityLabel="返回资料库"
        >
          <Icon name="chevron-left-2" size={15} color={c.accentText} />
        </TouchableOpacity>
        <View style={styles.headText}>
          <Text size={18} color={c.label} style={styles.title}>已下载歌曲</Text>
          <Text size={11} color={c.label3}>{`共 ${records.length} 首 · 保存于 Download/Synpair/music`}</Text>
        </View>
        {records.length
          ? (
              <TouchableOpacity
                style={[styles.dirBtn, { backgroundColor: c.accentSoft, borderColor: c.accent }]}
                activeOpacity={0.7}
                onPress={handleOpenDir}
                accessibilityLabel="打开下载文件夹"
              >
                <Icon name="add_folder" size={13} color={c.accentText} />
                <Text size={11.5} color={c.accentText} style={styles.dirBtnText}>文件</Text>
              </TouchableOpacity>
            )
          : null}
        {records.length
          ? (
              <TouchableOpacity
                style={[styles.roundBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
                activeOpacity={0.6}
                onPress={handleClear}
                accessibilityLabel="清空下载记录"
              >
                <Icon name="eraser" size={15} color={c.label2} />
              </TouchableOpacity>
            )
          : <View style={styles.roundBtn} />}
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomScrollPadding }]}
        showsVerticalScrollIndicator={false}
        onScroll={({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => { reportScroll(nativeEvent.contentOffset.y) }}
        scrollEventThrottle={16}
      >
        {records.length
          ? (
              <GlassCard>
                {records.map((item, index) => (
                  <View key={item.id}>
                    {index > 0 ? <View style={[styles.divider, { backgroundColor: c.separator }]} /> : null}
                    <RecordRow item={item} onRemove={handleRemove} onOpenFile={handleOpenFile} />
                  </View>
                ))}
              </GlassCard>
            )
          : (
              <View style={[styles.empty, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
                <Icon name="download-2" size={22} color={c.label3} />
                <Text size={13} color={c.label2} style={styles.emptyTitle}>还没有下载过歌曲</Text>
                <Text size={11} color={c.label3} style={styles.emptyDesc}>在播放页点「下载」，进度和记录都会出现在这里</Text>
              </View>
            )}
        <Text size={10.5} color={c.label3} style={styles.footnote}>
          记录只保存在本机；卸载重装或手动删除文件后，可在对应记录上选择「同时删除文件」清理。
        </Text>
      </ScrollView>
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 15,
    paddingTop: 2,
    paddingBottom: 12,
  },
  headText: {
    flex: 1,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  roundBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dirBtnText: {
    fontWeight: '700',
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  rowText: {
    flex: 1,
  },
  name: {
    fontWeight: '600',
  },
  singer: {
    marginTop: 2,
  },
  meta: {
    marginTop: 4,
  },
  fileName: {
    marginTop: 2,
  },
  removeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 55,
  },
  empty: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 42,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontWeight: '600',
  },
  emptyDesc: {
    textAlign: 'center',
    paddingHorizontal: 24,
    lineHeight: 16,
  },
  footnote: {
    marginTop: 14,
    paddingHorizontal: 4,
    lineHeight: 15,
  },
})

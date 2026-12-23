import { memo, useCallback, useRef, useState } from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import Input, { type InputType } from '@/components/common/Input'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { showMiniSheet } from '@/core/miniSheet'
import { toImageUri } from '@/utils/fs'
import { createStyle, toast } from '@/utils/tools'

interface Props {
  items: LX.BgHistoryItem[]
  onApply: (item: LX.BgHistoryItem) => void
  onRename: (item: LX.BgHistoryItem, name: string) => void
  onRemove: (item: LX.BgHistoryItem) => void
}

/**
 * 背景历史记录列表（图片/视频共用）。
 * 点条目应用该背景；点右侧「⋮」弹出 应用 / 重命名 / 删除。
 * 重命名走 ConfirmAlert + Input，保持和歌单重命名一致的交互。
 */
export default memo(({ items, onApply, onRename, onRemove }: Props) => {
  const c = useParallaxColors()
  const alertRef = useRef<ConfirmAlertType>(null)
  const inputRef = useRef<InputType>(null)
  const renameTargetRef = useRef<LX.BgHistoryItem | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

  const startRename = useCallback((item: LX.BgHistoryItem) => {
    renameTargetRef.current = item
    setRenameDraft(item.name)
    alertRef.current?.setVisible(true)
    requestAnimationFrame(() => {
      setTimeout(() => { inputRef.current?.focus() }, 300)
    })
  }, [])

  const confirmRename = useCallback(() => {
    const target = renameTargetRef.current
    if (!target) return
    const name = renameDraft.trim()
    if (!name) {
      toast('名称不能为空')
      return
    }
    onRename(target, name.slice(0, 100))
    alertRef.current?.setVisible(false)
  }, [renameDraft, onRename])

  const openMenu = useCallback((item: LX.BgHistoryItem) => {
    void showMiniSheet({
      title: item.name,
      subtitle: item.kind === 'video' ? '视频背景' : '图片背景',
      items: [
        { key: 'apply', label: '应用', icon: 'play' },
        { key: 'rename', label: '重命名', icon: 'menu' },
        { key: 'remove', label: '删除', icon: 'close', danger: true },
      ],
    }).then(key => {
      if (key === 'apply') onApply(item)
      else if (key === 'rename') startRename(item)
      else if (key === 'remove') onRemove(item)
    })
  }, [onApply, onRemove, startRename])

  if (!items.length) return null

  return (
    <>
      <View style={styles.list}>
        {items.map(item => (
          <View key={item.path} style={[styles.row, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}>
            <TouchableOpacity style={styles.main} activeOpacity={0.7} onPress={() => { onApply(item) }}>
              {item.kind === 'image'
                ? <Image source={{ uri: toImageUri(item.path) }} style={styles.thumb} resizeMode="cover" />
                : (
                    <View style={[styles.thumb, styles.videoThumb, { backgroundColor: c.accentSoft }]}>
                      <Icon name="play" size={13} color={c.accentText} />
                    </View>
                  )}
              <View style={styles.info}>
                <Text size={12.5} color={c.label} numberOfLines={1}>{item.name}</Text>
                <Text size={10} color={c.label3} numberOfLines={1}>{item.kind === 'video' ? '视频' : '图片'}</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.moreBtn}
              activeOpacity={0.6}
              onPress={() => { openMenu(item) }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="更多操作"
            >
              <Icon name="dots-vertical" size={13} color={c.label2} />
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <ConfirmAlert
        ref={alertRef}
        title="重命名"
        cancelText="取消"
        confirmText="保存"
        onConfirm={confirmRename}
      >
        <View style={[styles.renameWrap, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}>
          <Input
            ref={inputRef}
            value={renameDraft}
            onChangeText={setRenameDraft}
            placeholder="输入名称"
            clearBtn
            style={styles.renameInput}
          />
        </View>
      </ConfirmAlert>
    </>
  )
})

const styles = createStyle({
  list: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 8,
    gap: 10,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 11,
  },
  videoThumb: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
  },
  moreBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  renameWrap: {
    flexShrink: 1,
    minWidth: 260,
    height: 40,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  renameInput: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 220,
  },
})

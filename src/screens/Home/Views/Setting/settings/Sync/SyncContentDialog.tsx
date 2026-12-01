import { memo, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Switch from '@/components/common/CheckBox/Switch'
import Modal, { type ModalType } from '@/components/common/Modal'
import { GlassFrost } from '@/components/common/GlassBlur'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import type { SyncChoice } from '@/core/playlistSync'

export interface SyncTarget {
  id: string
  name: string
  count: number
}

export interface SyncSelection {
  /** 空数组 = 全部歌单 */
  ids: string[]
  includeData: boolean
  choice: SyncChoice
}

interface Props {
  visible: boolean
  lists: SyncTarget[]
  selected: string[]
  includeData: boolean
  onClose: () => void
  onConfirm: (selection: SyncSelection) => void
}

const DIRECTIONS: Array<{ key: SyncChoice, label: string, desc: string }> = [
  { key: 'merge', label: '智能合并', desc: '两边都保留，按歌曲 ID 去重' },
  { key: 'upload', label: '上传本机', desc: '用本机的歌单覆盖云端' },
  { key: 'download', label: '从云端拉取', desc: '用云端覆盖本机' },
]

/**
 * 「立即同步」前的同步内容选择
 *
 * 以前点立即同步只问方向，直接把所有歌单一股脑推上去。
 * 现在先让用户确认：要同步哪些歌单、要不要带上收藏 / 历史 / 统计 / 设置，
 * 最后再选方向，点「开始同步」才真正执行。
 */
export default memo(({ visible, lists, selected, includeData, onClose, onConfirm }: Props) => {
  const c = useParallaxColors()
  const modalRef = useRef<ModalType>(null)
  const [ids, setIds] = useState<string[]>(selected)
  const [withData, setWithData] = useState(includeData)
  const [choice, setChoice] = useState<SyncChoice>('merge')

  useEffect(() => {
    modalRef.current?.setVisible(visible)
    if (visible) {
      setIds(selected)
      setWithData(includeData)
    }
  }, [visible, selected, includeData])

  const allIds = lists.map(l => l.id)
  const isChecked = (id: string) => ids.length === 0 || ids.includes(id)

  const toggle = (id: string) => {
    if (ids.length === 0) {
      // 从「全部」取消一个 → 落成显式白名单
      setIds(allIds.filter(item => item !== id))
      return
    }
    const next = new Set(ids)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setIds(allIds.filter(item => next.has(item)))
  }

  const count = ids.length === 0 ? lists.length : ids.length

  return (
    <Modal ref={modalRef} blur={false} bgColor="rgba(18, 14, 28, 0.26)" onHide={onClose}>
      <View style={styles.host} pointerEvents="box-none">
        <View style={[styles.card, { backgroundColor: c.glassStrong, borderColor: c.glassBorderSoft, shadowColor: c.glassShadow }]}>
          <GlassFrost />
          <View style={styles.head}>
            <View style={styles.headText}>
              <Text size={17} color={c.label} style={styles.title}>立即同步</Text>
              <Text size={11.5} color={c.label2} style={styles.subtitle}>先选这次要同步的内容，确认后再开始</Text>
            </View>
            <TouchableOpacity
              style={[styles.close, { backgroundColor: c.fill }]}
              activeOpacity={0.7}
              onPress={() => { modalRef.current?.setVisible(false); onClose() }}
            >
              <Icon name="close" size={12} color={c.label2} />
            </TouchableOpacity>
          </View>

          <Text size={12} color={c.label3} style={styles.groupTitle}>同步内容 · 歌单</Text>
          <View style={[styles.listWrap, { borderColor: c.separator }]}>
            <View style={styles.listHead}>
              <Text size={11.5} color={c.label2}>已选 {count} / {lists.length}</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => { setIds([]) }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text size={11.5} color={c.accentText} style={styles.allBtn}>全选</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.list} nestedScrollEnabled>
              {lists.map(item => {
                const checked = isChecked(item.id)
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.row}
                    activeOpacity={0.65}
                    onPress={() => { toggle(item.id) }}
                  >
                    <View style={[styles.box, {
                      borderColor: checked ? c.accent : c.separator,
                      backgroundColor: checked ? c.accent : 'transparent',
                    }]}>
                      {checked ? <Icon name="checkbox-marked" size={11} color="#fff" /> : null}
                    </View>
                    <Text size={13} color={c.label} style={styles.rowName} numberOfLines={1}>{item.name}</Text>
                    <Text size={10.5} color={c.label3}>{item.count} 首</Text>
                  </TouchableOpacity>
                )
              })}
              {lists.length === 0 ? <Text size={12} color={c.label3} style={styles.empty}>还没有自建歌单</Text> : null}
            </ScrollView>
          </View>

          <View style={[styles.dataRow, { backgroundColor: c.fill }]}>
            <View style={styles.dataText}>
              <Text size={13} color={c.label}>附带其他数据</Text>
              <Text size={10.5} color={c.label3} numberOfLines={1}>收藏 · 不喜欢 · 播放历史 · 统计 · 设置</Text>
            </View>
            <Switch checked={withData} size={0.86} tintColors={{ true: c.accent, false: c.switchOff }} />
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => { setWithData(v => !v) }}
            />
          </View>

          <Text size={12} color={c.label3} style={styles.groupTitle}>同步方式</Text>
          <View style={styles.directions}>
            {DIRECTIONS.map(item => {
              const active = choice === item.key
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.dir, {
                    backgroundColor: active ? c.accentSoft : 'transparent',
                    borderColor: active ? c.accent : c.separator,
                  }]}
                  activeOpacity={0.7}
                  onPress={() => { setChoice(item.key) }}
                >
                  <Text size={12.5} color={active ? c.accentText : c.label} style={styles.dirLabel}>{item.label}</Text>
                  <Text size={9.5} color={active ? c.accentText : c.label3} numberOfLines={1}>{item.desc}</Text>
                </TouchableOpacity>
              )
            })}
          </View>

          <TouchableOpacity
            style={[styles.ok, { backgroundColor: c.accent }]}
            activeOpacity={0.8}
            onPress={() => {
              modalRef.current?.setVisible(false)
              onConfirm({ ids, includeData: withData, choice })
            }}
          >
            <Text size={13.5} color="#fff" style={styles.okText}>开始同步</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
})

const styles = createStyle({
  host: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '86%',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.26,
    shadowRadius: 28,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headText: {
    flex: 1,
  },
  title: {
    fontWeight: '800',
  },
  subtitle: {
    marginTop: 3,
  },
  close: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: {
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 6,
    marginBottom: 6,
  },
  listWrap: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    overflow: 'hidden',
  },
  listHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  allBtn: {
    fontWeight: '700',
  },
  list: {
    maxHeight: 190,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  box: {
    width: 17,
    height: 17,
    borderRadius: 6,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowName: {
    flex: 1,
  },
  empty: {
    padding: 14,
  },
  dataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  dataText: {
    flex: 1,
  },
  directions: {
    gap: 6,
  },
  dir: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dirLabel: {
    fontWeight: '700',
    marginBottom: 2,
  },
  ok: {
    marginTop: 14,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  okText: {
    fontWeight: '800',
  },
})

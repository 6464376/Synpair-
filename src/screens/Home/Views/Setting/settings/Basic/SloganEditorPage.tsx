import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { useParallaxColors } from '@/theme/parallaxColors'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { DEFAULT_SLOGANS } from '@/config/splashSlogans'

interface SloganItem {
  id: string
  text: string
}

let seq = 0
const makeId = () => `slogan_${Date.now().toString(36)}_${seq++}`

/** 开屏预览：和真实开屏一样逐字打出来，循环播放 */
const Preview = ({ lines }: { lines: string[] }) => {
  const c = useParallaxColors()
  const [text, setText] = useState('')
  const indexRef = useRef(-1)

  useEffect(() => {
    if (!lines.length) {
      setText('')
      return
    }
    let cancelled = false
    let interval: ReturnType<typeof setInterval> | null = null
    let wait: ReturnType<typeof setTimeout> | null = null

    const typeNext = () => {
      if (cancelled) return
      indexRef.current = (indexRef.current + 1) % lines.length
      const target = lines[indexRef.current]
      let cursor = 0
      setText('')
      interval = setInterval(() => {
        if (cancelled) return
        cursor++
        setText(target.slice(0, cursor))
        if (cursor >= target.length) {
          if (interval) clearInterval(interval)
          interval = null
          wait = setTimeout(typeNext, 1800)
        }
      }, 55)
    }

    typeNext()
    return () => {
      cancelled = true
      if (interval) clearInterval(interval)
      if (wait) clearTimeout(wait)
    }
  }, [lines])

  return (
    <View style={[styles.preview, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}>
      <Text size={9.5} color={c.label3} style={styles.previewTag}>开屏效果</Text>
      <Text size={13} color={c.label} style={styles.previewText}>
        {text}<Text size={13} color={c.accent}>|</Text>
      </Text>
    </View>
  )
}

/**
 * Slogan 文案编辑页
 * 关键点：每行的 key 用稳定 id，绝对不能把文案内容放进 key，
 * 否则每次输入都会重建 TextInput 导致输入框失焦（表现为「加不了文案、打不了字」）。
 */
export default memo(() => {
  const c = useParallaxColors()
  const slogans = useSettingValue('common.splashSlogans')

  const [items, setItems] = useState<SloganItem[]>(() => {
    const list = Array.isArray(slogans) ? slogans : []
    return list.map(text => ({ id: makeId(), text }))
  })
  const [focusId, setFocusId] = useState<string | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const pendingRef = useRef<string[] | null>(null)

  const flush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (!pendingRef.current) return
    updateSetting({ 'common.splashSlogans': pendingRef.current })
    pendingRef.current = null
  }, [])

  const persist = useCallback((next: SloganItem[]) => {
    const texts = next.map(item => item.text.trim()).filter(Boolean)
    pendingRef.current = texts
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(flush, 350)
  }, [flush])

  useEffect(() => () => { flush() }, [flush])

  const update = useCallback((next: SloganItem[]) => {
    setItems(next)
    persist(next)
  }, [persist])

  const handleChange = useCallback((id: string, text: string) => {
    const next = items.map(item => item.id === id ? { ...item, text } : item)
    setItems(next)
    persist(next)
  }, [items, persist])

  const handleDelete = useCallback((id: string) => {
    update(items.filter(item => item.id !== id))
  }, [items, update])

  const handleAdd = useCallback(() => {
    const item = { id: makeId(), text: '' }
    setFocusId(item.id)
    update([...items, item])
  }, [items, update])

  const handleUseDefaults = useCallback(() => {
    const next = DEFAULT_SLOGANS.map(text => ({ id: makeId(), text }))
    setFocusId(null)
    update(next)
  }, [update])

  const handleClear = useCallback(() => {
    setFocusId(null)
    update([])
  }, [update])

  const filled = items.filter(item => item.text.trim()).length

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <Text size={15} color={c.label} style={styles.headTitle}>开屏文案</Text>
        <Text size={11.5} color={c.label3} style={styles.headSub}>
          打开 App 时屏幕上逐字冒出来的那句话就在这里改 · 已保存 {filled} 条，每次随机显示一条
        </Text>
      </View>

      <Preview lines={items.map(item => item.text.trim()).filter(Boolean)} />

      <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        {
          items.length
            ? items.map((item, index) => (
              <View key={item.id} style={[styles.row, index > 0 ? { borderTopColor: c.separator, borderTopWidth: StyleSheet.hairlineWidth } : null]}>
                <View style={[styles.indexBadge, { backgroundColor: c.accentSoft }]}>
                  <Text size={10.5} color={c.accentText} style={styles.indexText}>{index + 1}</Text>
                </View>
                <TextInput
                  style={[styles.input, { color: c.label }]}
                  value={item.text}
                  multiline
                  autoFocus={focusId === item.id}
                  placeholder="写一句想说的话…"
                  placeholderTextColor={c.label3}
                  underlineColorAndroid="transparent"
                  onChangeText={text => { handleChange(item.id, text) }}
                  onBlur={flush}
                />
                <TouchableOpacity
                  style={styles.del}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => { handleDelete(item.id) }}
                  activeOpacity={0.6}
                  accessibilityLabel="删除这条文案"
                >
                  <Icon name="close" size={13} color={c.label3} />
                </TouchableOpacity>
              </View>
            ))
            : (
              <View style={styles.empty}>
                <Text size={13} color={c.label2} style={styles.emptyText}>
                  还没有自定义文案，开屏时会使用内置文案。
                </Text>
              </View>
            )
        }

        <TouchableOpacity
          style={[styles.addRow, items.length ? { borderTopColor: c.separator, borderTopWidth: StyleSheet.hairlineWidth } : null]}
          onPress={handleAdd}
          activeOpacity={0.6}
        >
          <View style={[styles.addIcon, { backgroundColor: c.accentSoft }]}>
            <Icon name="add_folder" size={14} color={c.accentText} />
          </View>
          <Text size={14} color={c.accentText} style={styles.addText}>添加一句文案</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tools}>
        <TouchableOpacity style={styles.toolBtn} onPress={handleUseDefaults} activeOpacity={0.6}>
          <Text size={12.5} color={c.accentText}>载入内置文案</Text>
        </TouchableOpacity>
        {items.length ? <View style={[styles.toolDot, { backgroundColor: c.separator }]} /> : null}
        {items.length
          ? (
            <TouchableOpacity style={styles.toolBtn} onPress={handleClear} activeOpacity={0.6}>
              <Text size={12.5} color={c.label3}>清空全部</Text>
            </TouchableOpacity>
          )
          : null}
      </View>

      {items.length ? (
        <Text size={11} color={c.label3} style={styles.footnote}>
          留空的条目不会保存；关闭上面的开关只是不在开屏显示，文案会保留。
        </Text>
      ) : null}
    </View>
  )
})

const styles = createStyle({
  container: {
    marginTop: 10,
  },
  head: {
    paddingHorizontal: 4,
    paddingBottom: 10,
  },
  headTitle: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  headSub: {
    marginTop: 3,
    lineHeight: 16,
  },
  preview: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 68,
  },
  previewTag: {
    letterSpacing: 2,
    marginBottom: 6,
  },
  previewText: {
    lineHeight: 20,
    textAlign: 'center',
  },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 9,
  },
  indexBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  indexText: {
    fontWeight: '700',
  },
  input: {
    flex: 1,
    minHeight: 28,
    fontSize: 14.5,
    padding: 0,
    paddingVertical: 4,
    textAlignVertical: 'top',
  },
  del: {
    padding: 5,
    marginTop: 2,
  },
  empty: {
    paddingHorizontal: 14,
    paddingVertical: 16,
  },
  emptyText: {
    lineHeight: 19,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  addIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {
    fontWeight: '600',
  },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingTop: 10,
  },
  toolBtn: {
    paddingVertical: 4,
  },
  toolDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    marginHorizontal: 10,
  },
  footnote: {
    paddingHorizontal: 4,
    paddingTop: 2,
    lineHeight: 15,
  },
})

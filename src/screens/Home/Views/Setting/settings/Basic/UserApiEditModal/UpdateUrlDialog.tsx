import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import Input, { type InputType } from '@/components/common/Input'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'

/**
 * 「更新地址」编辑框
 *
 * 自动更新需要一个稳定的拉取地址，用户在这里填一次即可：
 *  - 可以是脚本直链（.js）
 *  - 也可以是音源作者的发布页（HTML，里面挂着 .js 链接）
 * 保存后启动时会自动检查；留空表示这个源不参与自动更新。
 */

interface Params {
  name: string
  updateUrl: string
  onSave: (url: string) => void
}

export interface UpdateUrlDialogType {
  show: (params: Params) => void
}

export default forwardRef<UpdateUrlDialogType, {}>((props, ref) => {
  const c = useParallaxColors()
  const alertRef = useRef<ConfirmAlertType>(null)
  const inputRef = useRef<InputType>(null)
  const [visible, setVisible] = useState(false)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const paramsRef = useRef<Params | null>(null)

  useImperativeHandle(ref, () => ({
    show(params) {
      paramsRef.current = params
      setName(params.name)
      setText(params.updateUrl)
      setVisible(true)
      requestAnimationFrame(() => {
        alertRef.current?.setVisible(true)
        setTimeout(() => {
          inputRef.current?.focus()
        }, 260)
      })
    },
  }))

  const handleConfirm = () => {
    const url = text.trim()
    paramsRef.current?.onSave(url)
    alertRef.current?.setVisible(false)
  }

  const handleClear = () => {
    setText('')
  }

  if (!visible) return null

  return (
    <ConfirmAlert
      ref={alertRef}
      title="更新地址"
      onConfirm={handleConfirm}
      confirmText="保存"
      cancelText="取消"
      onHide={() => { setVisible(false) }}
    >
      <View style={styles.body}>
        <Text size={12} color={c.label2} style={styles.tip} numberOfLines={3}>
          {`给「${name}」填一个拉取地址，之后每次启动会自动检查并安装新版本。\n支持 .js 直链，也支持挂着音源链接的发布页。`}
        </Text>
        <Input
          ref={inputRef}
          placeholder="https://example.com/user-api.js"
          value={text}
          onChangeText={setText}
          style={{ ...styles.input, backgroundColor: c.fill, borderColor: c.glassBorderSoft }}
        />
        <TouchableOpacity onPress={handleClear} activeOpacity={0.6} style={styles.clearBtn}>
          <Text size={12} color={c.label3}>清空（不再自动更新）</Text>
        </TouchableOpacity>
      </View>
    </ConfirmAlert>
  )
})

const styles = createStyle({
  body: {
    flexShrink: 1,
    minWidth: 280,
  },
  tip: {
    lineHeight: 17,
    marginBottom: 10,
  },
  input: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
  },
  clearBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingVertical: 2,
  },
})

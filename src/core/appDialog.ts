/**
 * 全局自定义对话框（替代系统 Alert）
 *
 * 原来 confirmDialog / tipDialog 直接调 RN 的 Alert.alert，
 * 在 Android 上弹出的是系统原生白底方角窗口，跟 Synpair 的粉紫玻璃风格完全不搭。
 * 这里做一个应用内统一的对话框，所有确认/提示都走这一套。
 */

export interface AppDialogAction {
  key: string
  text: string
  /** confirm = 品牌色主按钮；cancel = 次要（玻璃底）；neutral = 次要（透明底） */
  kind?: 'confirm' | 'cancel' | 'neutral'
  danger?: boolean
}

export interface AppDialogOptions {
  title?: string
  message?: string
  actions: AppDialogAction[]
}

interface DialogState {
  visible: boolean
  options: AppDialogOptions
}

let state: DialogState = {
  visible: false,
  options: { actions: [] },
}
let resolver: ((key: string) => void) | null = null
const listeners = new Set<() => void>()

const emit = () => {
  listeners.forEach(fn => { fn() })
}

export const subscribeAppDialog = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export const getAppDialogState = () => state

/** 打开一个对话框，返回用户点击的 action key（背景关闭返回空串） */
export const showAppDialog = (options: AppDialogOptions): Promise<string> => {
  // 如果已经有对话框打开，先把它按取消处理，避免 Promise 永远悬着
  if (resolver) {
    resolver('')
    resolver = null
  }
  return new Promise<string>(resolve => {
    resolver = resolve
    state = { visible: true, options }
    emit()
    // 兜底：宿主还没挂载（例如启动阶段的权限提示）时不要让调用方一直等待
    setTimeout(() => {
      if (resolver === resolve && listeners.size === 0) {
        resolver = null
        state = { visible: false, options: state.options }
        resolve('')
      }
    }, 1500)
  })
}

/** 两按钮确认框的便捷封装 */
export const showConfirmDialog = async({ title, message, cancelText, confirmText, danger }: {
  title?: string
  message?: string
  cancelText?: string
  confirmText?: string
  danger?: boolean
}) => {
  const key = await showAppDialog({
    title,
    message,
    actions: [
      { key: 'cancel', text: cancelText || '取消', kind: 'cancel' },
      { key: 'confirm', text: confirmText || '确定', kind: 'confirm', danger },
    ],
  })
  return key === 'confirm'
}

export const closeAppDialog = (key: string) => {
  const fn = resolver
  resolver = null
  state = { visible: false, options: state.options }
  emit()
  // 等状态更新后再 resolve，避免调用方同步 setState 冲突
  if (fn) setTimeout(() => { fn(key) }, 0)
}

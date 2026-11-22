/**
 * 评论迷你面板的全局开关。
 *
 * 以前评论是往导航栈里 push 一个整屏页面（还会从右侧滑进来），
 * 观感很「原生」，也打断了播放页。现在统一改成播放页上浮的迷你窗口：
 * 任何地方调用 showCommentSheet()，由挂在播放页根部的 CommentSheetHost 负责渲染。
 */

type Listener = () => void

export interface CommentSheetState {
  visible: boolean
}

let state: CommentSheetState = { visible: false }
const listeners = new Set<Listener>()

const emit = () => {
  listeners.forEach(fn => { fn() })
}

export const showCommentSheet = () => {
  if (state.visible) return
  state = { visible: true }
  emit()
}

export const hideCommentSheet = () => {
  if (!state.visible) return
  state = { visible: false }
  emit()
}

export const getCommentSheetState = () => state

export const subscribeCommentSheet = (listener: Listener) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

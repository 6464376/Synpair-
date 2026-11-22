import { Component, type ErrorInfo, type ReactNode } from 'react'
import { TouchableOpacity, View } from 'react-native'
import Text from './Text'
import { log } from '@/utils/log'

interface Props {
  children: ReactNode
  /** 出错时的定位标识（页面/分组名） */
  name?: string
}

interface State {
  error: Error | null
}

/**
 * 错误边界：某个页面/分组在渲染时抛错，只把这一块替换成提示，
 * 不至于让整个 App 被全局致命错误弹窗打断。
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const detail = `[${this.props.name ?? 'screen'}] ${error?.message ?? ''}\n${error?.stack ?? ''}\n${info?.componentStack ?? ''}`
    console.log(detail)
    try {
      log.error(detail)
    } catch {}
  }

  handleRetry = () => {
    this.setState({ error: null })
  }

  render() {
    if (this.state.error) {
      return (
        <View style={{ paddingHorizontal: 20, paddingVertical: 24 }}>
          <Text size={14} color="#8A7A82" style={{ marginBottom: 12, lineHeight: 20 }}>
            这块内容出了点问题，已自动跳过，不影响其他功能。
          </Text>
          <TouchableOpacity onPress={this.handleRetry} activeOpacity={0.6} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text size={14} color="#5A84E7">重新加载</Text>
          </TouchableOpacity>
        </View>
      )
    }
    return this.props.children
  }
}

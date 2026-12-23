import { useEffect, useState } from 'react'
import { type EmitterSubscription } from 'react-native'
import { Navigation } from 'react-native-navigation'

export const useNavigationCommandComplete = (callback = () => {}) => {
  useEffect(() => {
    // Register the listener to all events related to our component
    let commandCompletedListener: EmitterSubscription | null = Navigation.events().registerCommandCompletedListener(({ commandId }) => {
      callback()
      if (!commandCompletedListener) return
      commandCompletedListener.remove()
      commandCompletedListener = null
    })
    return () => {
      // Make sure to unregister the listener during cleanup
      if (!commandCompletedListener) return
      commandCompletedListener.remove()
      commandCompletedListener = null
    }
  }, [callback])
}
export const useNavigationComponentDidAppear = (componentId: string, callback = () => {}) => {
  useEffect(() => {
    const listener = {
      componentDidAppear: () => {
        callback()
      },
    }
    // Register the listener to all events related to our component
    const unsubscribe = Navigation.events().registerComponentListener(listener, componentId)
    return () => {
      // Make sure to unregister the listener during cleanup
      unsubscribe.remove()
    }
  }, [callback, componentId])
}

export const onNavigationComponentDidDisappearEvent = (componentId: string, callback = () => {}) => {
  const listener = {
    componentDidDisappear: () => {
      callback()
    },
  }
  const unsubscribe = Navigation.events().registerComponentListener(listener, componentId)
  return unsubscribe
}

export const useNavigationComponentDidDisappear = (componentId: string, callback = () => {}) => {
  useEffect(() => {
    const unsubscribe = onNavigationComponentDidDisappearEvent(componentId, callback)
    return () => {
      // Make sure to unregister the listener during cleanup
      unsubscribe.remove()
    }
  }, [callback, componentId])
}

/**
 * 当前原生页面是否处于顶层可见状态。
 * 用 componentDidAppear / componentDidDisappear 追踪，供 PageContent 判断是否播放全局背景视频。
 * componentId 为空时（非页面级容器）始终视为可见，避免额外开销。
 */
export const useScreenFocused = (componentId?: string): boolean => {
  const [focused, setFocused] = useState(true)
  useEffect(() => {
    if (!componentId) return
    const listener = {
      componentDidAppear: () => { setFocused(true) },
      componentDidDisappear: () => { setFocused(false) },
    }
    const unsubscribe = Navigation.events().registerComponentListener(listener, componentId)
    return () => { unsubscribe.remove() }
  }, [componentId])
  return focused
}

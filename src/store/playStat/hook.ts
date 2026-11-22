import { useEffect, useState } from 'react'
import { state } from './state'
import { event } from './event'


/**
 * 订阅播放统计数据版本号，用于驱动页面在统计更新时重新计算。
 */
export const usePlayStatVersion = () => {
  const [version, setVersion] = useState(state.version)

  useEffect(() => {
    const handleUpdate = () => {
      setVersion(state.version)
    }
    event.on('stat_changed', handleUpdate)
    return () => {
      event.off('stat_changed', handleUpdate)
    }
  }, [])

  return version
}

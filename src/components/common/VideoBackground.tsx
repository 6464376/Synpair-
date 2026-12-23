import { requireNativeComponent, type ViewProps } from 'react-native'

/**
 * 全屏歌词「背景视频」原生桥接组件。
 * 底层是 media3-ExoPlayer 静音循环渲染，铺满容器、裁切无黑边，
 * 再叠加一层可调透明度的暗色蒙版。不拦截任何触摸事件（仅作视觉背景）。
 */
export interface VideoBackgroundProps extends ViewProps {
  /** 视频地址：file:// 本地路径 / content:// / http(s):// 网络链接 */
  src: string
  /** 暗色蒙版透明度 0~1，默认 0.35 */
  dim?: number
  /** 是否播放（默认 true）。多页面栈下只让顶层页面播放，避免多个 ExoPlayer 同时解码 */
  playing?: boolean
}

const NativeVideoBackground = requireNativeComponent<VideoBackgroundProps>('SynpairVideoBackground')

export default NativeVideoBackground

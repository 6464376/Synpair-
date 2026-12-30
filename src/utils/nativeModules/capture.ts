import { NativeModules } from 'react-native'

/**
 * 报告导出：原生用 Canvas 画一张 1080 宽的图，存到 Download/Synpair/share。
 * 不依赖截屏，所以不受滚动位置、裁剪和 RN 版本影响。
 */
interface CaptureBridge {
  exportReport: (data: Record<string, unknown>) => Promise<string>
  shareImage?: (filePath: string, title: string) => Promise<boolean>
}

const bridge = (NativeModules as Record<string, CaptureBridge | undefined>).SynpairCapture

export interface ReportImagePayload {
  title: string
  subtitle: string
  totalPlays: number
  totalSeconds: number
  activeDays: number
  topSongs: Array<{ name: string, singer: string, count: number }>
  topArtists: Array<{ name: string, count: number }>
  cities: Array<{ name: string, count: number }>
  hours: number[]
  accent?: string
  stamp?: string
}

export const isReportImageAvailable = () => bridge != null

/** 是否支持调起系统分享面板把报告图片发到其它 App */
export const isReportShareAvailable = () => bridge != null && typeof bridge.shareImage === 'function'

/** 返回保存后的绝对路径 */
export const exportReportImage = async(data: ReportImagePayload): Promise<string> => {
  if (!bridge) throw new Error('当前平台不支持导出图片')
  return bridge.exportReport(data as unknown as Record<string, unknown>)
}

/** 唤起系统分享面板（QQ / 微信 / 抖音等）分享刚导出的图片 */
export const shareReportImage = async(filePath: string, title: string): Promise<boolean> => {
  if (!bridge?.shareImage) throw new Error('当前平台不支持分享图片')
  return bridge.shareImage(filePath, title)
}

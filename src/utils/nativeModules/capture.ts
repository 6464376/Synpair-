import { NativeModules } from 'react-native'

/**
 * 报告导出：原生用 Canvas 画一张 1080 宽的图，存到 Download/Synpair/share。
 * 不依赖截屏，所以不受滚动位置、裁剪和 RN 版本影响。
 */
interface CaptureBridge {
  exportReport: (data: Record<string, unknown>) => Promise<string>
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
  hours: number[]
  accent?: string
  stamp?: string
}

export const isReportImageAvailable = () => bridge != null

/** 返回保存后的绝对路径 */
export const exportReportImage = async(data: ReportImagePayload): Promise<string> => {
  if (!bridge) throw new Error('当前平台不支持导出图片')
  return bridge.exportReport(data as unknown as Record<string, unknown>)
}

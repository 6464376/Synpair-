/**
 * 播放地址探测：用 Range 请求探一下 URL 是否真的能返回音频流，
 * 供播放失败策略 / 音质校验使用。
 *
 * lx-x 原版依赖 rn-fetch-blob 下载到临时文件再读大小；synpair 已用
 * react-native-fs + react-native-file-system，这里直接用原生 fetch 发
 * `Range: bytes=0-0`，从响应头里读 content-range / content-length 即可，
 * 不额外引入 rn-fetch-blob。
 */
export const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'

export interface FileProbeResult {
  status: number
  headers: Headers
  totalBytes: number
}

export const probeGetRangeToFile = async(
  url: string,
  extraHeaders: Record<string, string> = {},
  timeout = 10000,
): Promise<FileProbeResult | null> => {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeout)
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Range: 'bytes=0-0', ...extraHeaders },
      signal: controller.signal,
    })
    clearTimeout(timer)

    let totalBytes = 0
    const contentRange = resp.headers.get('content-range')
    const rangeTotal = contentRange?.match(/\/(\d+)\s*$/)?.[1]
    if (rangeTotal) totalBytes = parseInt(rangeTotal, 10)
    if (!totalBytes) {
      const cl = resp.headers.get('content-length')
      if (cl) totalBytes = parseInt(cl, 10)
    }

    return { status: resp.status, headers: resp.headers, totalBytes }
  } catch {
    return null
  }
}

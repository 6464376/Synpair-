/**
 * 设备音质自动适配
 *
 * 根据系统实际音频输出能力，选择设备能真正发挥的最高音质档位，
 * 并与当前音源脚本支持的档位取交集，避免选到"设备支持但音源没有"的档位。
 * 蓝牙耳机 / 有线耳机插拔时会自动重新检测并切换。
 */
import { getAudioCapabilities, onAudioDeviceChange, type DeviceAudioCapabilities } from '@/utils/nativeModules/utils'
import settingState from '@/store/setting/state'
import { updateSetting } from '@/core/common'
import { toast } from '@/utils/tools'

/** 从高到低，映射设备能力可支持的最高档位 */
export const pickMaxQualityByDevice = (info: DeviceAudioCapabilities): LX.Quality => {
  const codecs = info.codecs ?? []
  const hasFlac = codecs.includes('audio/flac')
  const hasLossy = codecs.includes('audio/mpeg') || codecs.includes('audio/mp4a-latm') || codecs.includes('audio/opus')
  const hiRes = info.sampleRate >= 96000 && (info.proAudio || info.lowLatency)

  if (hiRes && hasFlac) return 'flac24bit'
  if (hasFlac) return 'flac'
  if (hasLossy) return '320k'
  return '128k'
}

export const QUALITY_RANK: LX.Quality[] = ['128k', '192k', '320k', 'flac', 'flac24bit', 'wav', 'ape']

/** 取设备能力与音源支持档位中，双方都支持的最高档 */
const intersectQuality = (deviceQuality: LX.Quality, sourceQualities?: LX.Quality[]): LX.Quality => {
  if (!sourceQualities?.length) return deviceQuality
  const deviceRank = QUALITY_RANK.indexOf(deviceQuality)
  let best: LX.Quality = '128k'
  for (const q of sourceQualities) {
    const rank = QUALITY_RANK.indexOf(q)
    if (rank >= 0 && rank <= deviceRank && rank > QUALITY_RANK.indexOf(best)) best = q
  }
  return best
}

/** 检测设备并自动切换到最高可用音质；返回实际应用的档位 */
export const autoApplyQualityForDevice = async(showTip = false): Promise<LX.Quality | null> => {
  if (!settingState.setting['player.autoQualityByDevice']) return null
  const info = await getAudioCapabilities()
  if (!info) return null

  const source = settingState.setting['common.apiSource']
  const sourceQualities = global.lx.qualityList?.[source as keyof typeof global.lx.qualityList] as LX.Quality[] | undefined
  const target = intersectQuality(pickMaxQualityByDevice(info), sourceQualities)
  const current = settingState.setting['player.playQuality']
  if (target !== current) {
    updateSetting({ 'player.playQuality': target })
    if (showTip) toast(`已按设备自动切换到 ${target.toUpperCase()}`, 'short')
  }
  return target
}

/** 初始化设备变化监听：设备插拔后自动重新适配音质 */
export const initDeviceQualityAutoSwitch = (): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const off = onAudioDeviceChange(() => {
    // 设备切换瞬间系统能力可能还没稳定，延迟一点再读
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { void autoApplyQualityForDevice(true) }, 1200)
  })
  return () => {
    if (timer) clearTimeout(timer)
    off()
  }
}

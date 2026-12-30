import { AppState, NativeEventEmitter, NativeModules } from 'react-native'

const { UtilsModule } = NativeModules

export const exitApp = UtilsModule.exitApp

export const getSupportedAbis = UtilsModule.getSupportedAbis

export const installApk = (filePath: string, fileProviderAuthority: string) => UtilsModule.installApk(filePath, fileProviderAuthority)

/** 用系统文件管理器打开目录，返回是否成功拉起 */
export const openFolder = async(path: string): Promise<boolean> => {
  try {
    return await UtilsModule.openFolder(path) as boolean
  } catch {
    return false
  }
}

/** 用系统默认播放器/文件管理器打开单个音频文件，返回是否成功拉起 */
export const openFile = async(filePath: string): Promise<boolean> => {
  try {
    return await UtilsModule.openFile(filePath) as boolean
  } catch {
    return false
  }
}

/** 打开系统「默认应用」设置页，方便把 Synpair 设为默认音乐播放器 */
export const openDefaultMusicSettings = async(): Promise<boolean> => {
  try {
    return await UtilsModule.openDefaultMusicSettings() as boolean
  } catch {
    return false
  }
}

/** 用 MediaStore 把文本可靠写入公共「下载」目录（Android 10+ 无需存储权限），返回真实路径 */
export const saveTextToDownloads = async(fileName: string, content: string): Promise<string | null> => {
  try {
    return await UtilsModule.saveTextToDownloads(fileName, content) as string | null
  } catch {
    return null
  }
}


export const screenkeepAwake = () => {
  if (global.lx.isScreenKeepAwake) return
  global.lx.isScreenKeepAwake = true
  UtilsModule.screenkeepAwake()
}
export const screenUnkeepAwake = () => {
  // console.log('screenUnkeepAwake')
  if (!global.lx.isScreenKeepAwake) return
  global.lx.isScreenKeepAwake = false
  UtilsModule.screenUnkeepAwake()
}

export const getWIFIIPV4Address = UtilsModule.getWIFIIPV4Address as () => Promise<string>

/** 拉起系统相册选图，返回复制到应用私有目录后的持久路径；destName 用于区分不同用途，避免互相覆盖 */
export const openImageGallery = async(destName?: string): Promise<string | null> => {
  try {
    return await UtilsModule.openImageGallery(destName) as string | null
  } catch {
    return null
  }
}

/** 拉起系统选择视频，返回复制到应用私有目录后的持久路径；destName 用于区分用途（扩展名按源格式保留） */
export const openVideoGallery = async(destName?: string): Promise<string | null> => {
  try {
    return await UtilsModule.openVideoGallery(destName) as string | null
  } catch {
    return null
  }
}

/**
 * 运行时切换桌面图标（无需重新打包）。
 * iconKey 对应 activity-alias：default / sy / waveform / note / heart / infinity。
 */
export const changeAppIcon = async(iconKey: string): Promise<boolean> => {
  try {
    return await UtilsModule.changeAppIcon(iconKey) as boolean
  } catch {
    return false
  }
}

export const getDeviceName = async(): Promise<string> => {
  return UtilsModule.getDeviceName().then((deviceName: string) => deviceName || 'Unknown')
}

export interface DeviceAudioOutput {
  type: number
  productName: string
  sampleRates: number[]
}

export interface DeviceAudioCapabilities {
  sampleRate: number
  framesPerBuffer: number
  lowLatency: boolean
  proAudio: boolean
  sdkInt: number
  device: string
  outputs: DeviceAudioOutput[]
  codecs: string[]
}

/** 读取设备音频输出能力（采样率 / 输出设备 / 解码格式） */
export const getAudioCapabilities = async(): Promise<DeviceAudioCapabilities | null> => {
  try {
    return await UtilsModule.getAudioCapabilities() as DeviceAudioCapabilities
  } catch {
    return null
  }
}

export const isNotificationsEnabled = UtilsModule.isNotificationsEnabled as () => Promise<boolean>

export const requestNotificationPermission = async() => new Promise<boolean>((resolve) => {
  let subscription = AppState.addEventListener('change', (state) => {
    if (state != 'active') return
    subscription.remove()
    setTimeout(() => {
      void isNotificationsEnabled().then(resolve)
    }, 1000)
  })
  UtilsModule.openNotificationPermissionActivity().then((result: boolean) => {
    if (result) return
    subscription.remove()
    resolve(false)
  })
})

export const shareText = async(shareTitle: string, title: string, text: string): Promise<void> => {
  UtilsModule.shareText(shareTitle, title, text)
}

export const getSystemLocales = async(): Promise<string> => {
  return UtilsModule.getSystemLocales()
}

export const onScreenStateChange = (handler: (state: 'ON' | 'OFF') => void): () => void => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  const eventEmitter = new NativeEventEmitter(UtilsModule)
  const eventListener = eventEmitter.addListener('screen-state', event => {
    handler(event.state as 'ON' | 'OFF')
  })

  return () => {
    eventListener.remove()
  }
}

/** 监听音频输出设备变化（蓝牙 / 有线耳机插拔），用于自动重新适配音质 */
export const onAudioDeviceChange = (handler: (action: 'added' | 'removed') => void): () => void => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  const eventEmitter = new NativeEventEmitter(UtilsModule)
  const eventListener = eventEmitter.addListener('audio-device-changed', event => {
    handler(event.action as 'added' | 'removed')
  })
  return () => { eventListener.remove() }
}

export const getWindowSize = async(): Promise<{ width: number, height: number }> => {
  return UtilsModule.getWindowSize()
}

export const onWindowSizeChange = (handler: (size: { width: number, height: number }) => void): () => void => {
  UtilsModule.listenWindowSizeChanged()
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  const eventEmitter = new NativeEventEmitter(UtilsModule)
  const eventListener = eventEmitter.addListener('screen-size-changed', event => {
    handler(event as { width: number, height: number })
  })

  return () => {
    eventListener.remove()
  }
}

export const isIgnoringBatteryOptimization = async(): Promise<boolean> => {
  return UtilsModule.isIgnoringBatteryOptimization()
}

export const requestIgnoreBatteryOptimization = async() => new Promise<boolean>((resolve) => {
  let subscription = AppState.addEventListener('change', (state) => {
    if (state != 'active') return
    subscription.remove()
    setTimeout(() => {
      void isIgnoringBatteryOptimization().then(resolve)
    }, 1000)
  })
  UtilsModule.requestIgnoreBatteryOptimization().then((result: boolean) => {
    if (!result) {
      subscription.remove()
      resolve(false)
      return
    }
    // 已经忽略电池优化时原生直接返回 true、不会跳系统页，这里补一次检测避免 Promise 悬挂
    void isIgnoringBatteryOptimization().then(ignoring => {
      if (ignoring) {
        subscription.remove()
        resolve(true)
      }
    })
  }).catch(() => {
    subscription.remove()
    resolve(false)
  })
})

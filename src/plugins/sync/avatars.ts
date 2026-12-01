/**
 * Synpair 预设头像
 *
 * 用内置的 IcoMoon 图标 + 淡彩底色拼出「图标头像」，不依赖图片资源或网络。
 * avatar id 形如 avatar-01，会同步到服务端保存，换设备登录后也能还原。
 */
export interface PresetAvatar {
  id: string
  /** 图标名（见 resources/fonts/selection.json） */
  icon: string
  /** 底色（浅色） */
  bg: string
  /** 图标色（深色） */
  fg: string
}

export const PRESET_AVATARS: PresetAvatar[] = [
  { id: 'avatar-01', icon: 'love', bg: '#FFD3E3', fg: '#C9487A' },
  { id: 'avatar-02', icon: 'album', bg: '#D3E6FF', fg: '#376CC0' },
  { id: 'avatar-03', icon: 'music_time', bg: '#E2DBFF', fg: '#6752C4' },
  { id: 'avatar-04', icon: 'leaderboard', bg: '#D6F2E3', fg: '#2C8A60' },
  { id: 'avatar-05', icon: 'list-loop', bg: '#D8F0F4', fg: '#2A8892' },
  { id: 'avatar-06', icon: 'add-music', bg: '#FFE8C5', fg: '#AE7116' },
  { id: 'avatar-07', icon: 'play', bg: '#FFD9D1', fg: '#CF5A47' },
  { id: 'avatar-08', icon: 'single-loop', bg: '#FFD9C9', fg: '#C2562C' },
  { id: 'avatar-09', icon: 'logo', bg: '#DDE4F7', fg: '#4A5AA6' },
  { id: 'avatar-10', icon: 'available_updates', bg: '#FFF3C4', fg: '#B58A12' },
  { id: 'avatar-11', icon: 'thumbs-up', bg: '#D6F2E3', fg: '#2C8A60' },
  { id: 'avatar-12', icon: 'download-2', bg: '#E0E7FF', fg: '#4F5BC7' },
]

export const getPresetAvatar = (id: string): PresetAvatar | null => {
  return PRESET_AVATARS.find(a => a.id === id) ?? null
}

export const DEFAULT_AVATAR_ID = 'avatar-03'

/**
 * 从系统相册/文件选择器选一张图片作为头像，返回 base64 data URI。
 * 用 react-native-file-system 的 openDocument（Android 系统文件选择器，
 * 能浏览相册图库），读成 base64 后拼成 data URI，随账号同步到服务器。
 * 用户取消选择时返回 null。
 */
export const pickImageAvatar = async (): Promise<string | null> => {
  try {
    // 延迟导入，避免在非 Android 平台/无依赖环境解析报错
    const { selectFile, readFile } = await import('@/utils/fs')
    const file = await selectFile({ mimeTypes: ['image/*'] })
    if (!file || !file.path) return null
    const base64 = await readFile(file.path, 'base64')
    if (!base64) return null
    // 由文件名推断扩展名，做 data URI 的 mime 标注；默认 png
    const ext = (file.name?.split('.').pop() ?? 'png').toLowerCase()
    const mime = ext === 'jpg' ? 'jpeg' : ext === 'jpeg' ? 'jpeg' : ext === 'png' ? 'png' : ext === 'webp' ? 'webp' : ext === 'gif' ? 'gif' : 'png'
    return `data:image/${mime};base64,${base64}`
  } catch {
    return null
  }
}

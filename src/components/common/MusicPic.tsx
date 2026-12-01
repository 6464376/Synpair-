/**
 * 音乐封面组件（解决"现在就听 / 推荐歌曲"有时不显示图片）
 *
 * 榜单/最近播放返回的歌曲对象里 meta.picUrl 经常是空的，
 * 之前直接把它传给 Image 就只能显示占位图，而且没有任何异步解析。
 * 这里在拿到 picUrl 为空时异步调用 getPicPath 解析真实封面，
 * 并用模块级 LRU 缓存 + in-flight 去重，避免同一首歌并发请求。
 *
 * 来源：starkyYourEyes/lx-music-mobile 的 TrackArtwork（Apache-2.0），
 * 已适配 Synpair 的 Image 组件与自定义 style。
 */
import { memo, useEffect, useState, type ComponentProps } from 'react'
import Image from './Image'
import { getPicPath } from '@/core/music'

const resolved = new Map<string, string>()
const pending = new Map<string, Promise<string>>()
const MAX_CACHE = 520

interface Props {
  musicInfo: LX.Music.MusicInfo
  style?: ComponentProps<typeof Image>['style']
  resizeMode?: ComponentProps<typeof Image>['resizeMode']
}

export default memo(({ musicInfo, style, resizeMode }: Props) => {
  const direct = musicInfo.meta?.picUrl
  const key = `${musicInfo.source}:${musicInfo.id}`
  const [loaded, setLoaded] = useState<{ key: string, url: string } | null>(null)

  // webdav: 等自定义 scheme 交给 Image 会报错，直接当作没有直链
  const directUrl = direct && !direct.startsWith('webdav:') ? direct : undefined
  const url = directUrl ?? (loaded?.key == key ? loaded.url : resolved.get(key))

  useEffect(() => {
    if (directUrl != null || resolved.has(key) || !musicInfo.meta) return
    let active = true
    let request = pending.get(key)
    if (!request) {
      request = getPicPath({ musicInfo }).then(value => {
        if (value) {
          if (resolved.size >= MAX_CACHE) resolved.delete(resolved.keys().next().value!)
          resolved.set(key, value)
        }
        return value
      }).finally(() => { pending.delete(key) })
      pending.set(key, request)
    }
    void request.then(value => { if (active) setLoaded({ key, url: value }) }).catch(() => {})
    return () => { active = false }
  }, [key, directUrl, musicInfo])

  return <Image url={url} style={style} resizeMode={resizeMode} />
})

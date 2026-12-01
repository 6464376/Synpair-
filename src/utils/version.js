import { httpGet } from '@/utils/request'
import { downloadFile, stopDownload, temporaryDirectoryPath } from '@/utils/fs'
import { getSupportedAbis, installApk } from '@/utils/nativeModules/utils'
import { APP_PROVIDER_NAME } from '@/config/constant'

const abis = [
  'arm64-v8a',
  'armeabi-v7a',
  'x86_64',
  'x86',
  'universal',
]

/**
 * 更新源：Synpair 自己的 GitHub Releases
 *
 * 旧版把「洛雪音乐」官方版本检查整段删掉了，导致装了就再也收不到更新。
 * 这里改成读本仓库最新 release：
 *  - 版本号取 tag_name（v1.7.2 → 1.7.2）
 *  - 更新说明取 release body
 *  - 安装包按当前设备的 ABI 在 assets 里挑，找不到再退回 universal
 */
const REPO = '6464376/Synpair-'
const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`

let cachedAssets = []

const request = async(url, retryNum = 0, options = {}) => {
  return new Promise((resolve, reject) => {
    httpGet(url, {
      timeout: 10000,
      headers: { Accept: 'application/vnd.github+json', ...(options.headers ?? {}) },
    }, (err, resp, body) => {
      if (err || resp.statusCode != 200) {
        ++retryNum >= 3
          ? reject(err || new Error(resp.statusMessage || resp.statusCode))
          : request(url, retryNum, options).then(resolve).catch(reject)
      } else resolve(body)
    })
  })
}

export const getVersionInfo = async() => {
  const release = await request(RELEASE_API)
  const version = String(release.tag_name ?? release.name ?? '').replace(/^v/i, '').trim()
  if (!version) throw new Error('failed')
  cachedAssets = Array.isArray(release.assets) ? release.assets : []
  return {
    version,
    desc: String(release.body ?? ''),
    history: [],
    publishedAt: release.published_at,
  }
}

const getTargetAbi = async() => {
  const supportedAbis = await getSupportedAbis()
  for (const abi of abis) {
    if (supportedAbis.includes(abi)) return abi
  }
  return abis[abis.length - 1]
}
let downloadJobId = null
const noop = (total, download) => {}
let apkSavePath

export const downloadNewVersion = async(version, onDownload = noop) => {
  const abi = await getTargetAbi()
  // 优先用 release 里实际存在的 asset，否则按约定拼一个地址兜底
  const asset = cachedAssets.find(item => String(item.name).includes(`-${abi}.apk`))
    ?? cachedAssets.find(item => String(item.name).includes('universal.apk'))
    ?? cachedAssets[0]
  const url = asset?.browser_download_url
    ?? `https://github.com/${REPO}/releases/download/v${version}/Synpair-v${version}-${abi}.apk`
  const savePath = temporaryDirectoryPath + '/Synpair.apk'

  if (downloadJobId) stopDownload(downloadJobId)

  const { jobId, promise } = downloadFile(url, savePath, {
    progressInterval: 500,
    connectionTimeout: 20000,
    readTimeout: 30000,
    begin({ statusCode, contentLength }) {
      onDownload(contentLength, 0)
      // switch (statusCode) {
      //   case 200:
      //   case 206:
      //     break
      //   default:
      //     onDownload(null, contentLength, 0)
      //     break
      // }
    },
    progress({ contentLength, bytesWritten }) {
      onDownload(contentLength, bytesWritten)
    },
  })
  downloadJobId = jobId
  return promise.then(() => {
    apkSavePath = savePath
    return updateApp()
  })
}

export const updateApp = async() => {
  if (!apkSavePath) throw new Error('apk Save Path is null')
  await installApk(apkSavePath, APP_PROVIDER_NAME)
}

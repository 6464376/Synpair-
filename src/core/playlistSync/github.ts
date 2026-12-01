/**
 * GitHub 歌单同步（移植自 github-playlist-sync.ts，按 RN 环境重写）
 *
 * 云端只存一个 JSON 文件（默认 playlists.json），结构：
 *   { format: 'music-playlists', version, updatedAt, playlists: [{ id, name, tracks, updatedAt }] }
 *
 * 与参考实现相比的改动：
 *  - 修掉了参考代码里的几处语法错误（`1 updatedAt`、`tracks.has.id`、缺失的 if 等）
 *  - Track 额外保留 source / interval / meta / albumName，下载回来能直接播放，
 *    而不是只剩一个 ID 的空壳歌曲
 *  - 读取时做结构校验，云端文件被手改坏了会给出明确报错，而不是崩在 JSON.parse
 *  - 401 / 403 / 404 / 409 分别给出可操作的中文提示（token 失效、无权限、文件不存在、SHA 冲突）
 */

export const SYNC_FILE_FORMAT = 'music-playlists'
const API = 'https://api.github.com'

export interface SyncTrack {
  id: string
  title: string
  artist: string
  addedAt: string
  source?: string
  interval?: string | null
  meta?: Record<string, unknown>
  albumName?: string
}

export interface SyncPlaylist {
  id: string
  name: string
  tracks: SyncTrack[]
  updatedAt: string
}

export interface SyncFile {
  format: string
  version: number
  updatedAt: string
  playlists: SyncPlaylist[]
}

export interface GitHubTarget {
  token: string
  owner: string
  repo: string
  /** 仓库内文件路径，默认 playlists.json */
  path?: string
}

export type SyncChoice = 'upload' | 'download' | 'merge' | 'cancel'

export class GitHubError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.name = 'GitHubError'
    this.status = status
  }
}

const encodeBase64 = (text: string) => Buffer.from(text, 'utf8').toString('base64')
const decodeBase64 = (base64: string) => Buffer.from(base64.replace(/\s/g, ''), 'base64').toString('utf8')

const trimSlash = (value: string) => value.trim().replace(/^\/+/, '').replace(/\/+$/, '')

/** 校验并规整云端文件；结构不对直接抛错，避免半截数据写进本地歌单 */
export const normalizeSyncFile = (value: unknown): SyncFile => {
  const raw = value as Partial<SyncFile> | null
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.playlists)) {
    throw new GitHubError('云端文件的格式不对：缺少 playlists 列表')
  }

  const playlists: SyncPlaylist[] = []
  for (const item of raw.playlists) {
    const playlist = item as Partial<SyncPlaylist>
    if (!playlist || typeof playlist.id !== 'string' || !playlist.id) continue
    const tracks: SyncTrack[] = []
    if (Array.isArray(playlist.tracks)) {
      for (const track of playlist.tracks) {
        const t = track as Partial<SyncTrack>
        if (!t || typeof t.id !== 'string' || !t.id) continue
        tracks.push({
          id: t.id,
          title: typeof t.title === 'string' ? t.title : '',
          artist: typeof t.artist === 'string' ? t.artist : '',
          addedAt: typeof t.addedAt === 'string' ? t.addedAt : new Date().toISOString(),
          source: typeof t.source === 'string' ? t.source : undefined,
          interval: typeof t.interval === 'string' ? t.interval : null,
          meta: t.meta && typeof t.meta === 'object' ? t.meta : undefined,
          albumName: typeof t.albumName === 'string' ? t.albumName : undefined,
        })
      }
    }
    playlists.push({
      id: playlist.id,
      name: typeof playlist.name === 'string' && playlist.name ? playlist.name : '未命名歌单',
      tracks,
      updatedAt: typeof playlist.updatedAt === 'string' ? playlist.updatedAt : new Date().toISOString(),
    })
  }

  return {
    format: SYNC_FILE_FORMAT,
    version: Number.isFinite(Number(raw.version)) ? Number(raw.version) : 1,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    playlists,
  }
}

export class GitHubPlaylistSync {
  private readonly token: string
  private readonly owner: string
  private readonly repo: string
  private readonly filePath: string

  constructor(target: GitHubTarget) {
    this.token = target.token.trim()
    this.owner = trimSlash(target.owner)
    this.repo = trimSlash(target.repo)
    let path = trimSlash(target.path ?? '')
    if (!path) path = 'playlists.json'
    this.filePath = path
  }

  private get fileUrl() {
    return `${API}/repos/${this.owner}/${this.repo}/contents/${this.filePath}`
  }

  private headers(): Record<string, string> {
    return {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${this.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    }
  }

  private async explain(response: Response): Promise<GitHubError> {
    let detail = ''
    try {
      const text = await response.text()
      try {
        const json = JSON.parse(text)
        detail = typeof json?.message === 'string' ? json.message : text
      } catch {
        detail = text
      }
    } catch {
      // 读不到响应体就不带细节
    }
    detail = detail.slice(0, 160)

    switch (response.status) {
      case 401:
        return new GitHubError('GitHub 令牌无效或已过期，请重新绑定', 401)
      case 403:
        return new GitHubError(`没有仓库权限（或触发了频率限制），请确认令牌勾选了 repo 权限${detail ? `：${detail}` : ''}`, 403)
      case 404:
        return new GitHubError(`仓库不存在或路径写错：${this.owner}/${this.repo}/${this.filePath}`, 404)
      case 409:
        return new GitHubError('云端文件已被其它设备改过，请重新检查后再上传', 409)
      case 422:
        return new GitHubError(`GitHub 拒绝了这次提交${detail ? `：${detail}` : ''}`, 422)
      default:
        return new GitHubError(`GitHub 请求失败（${response.status}）${detail ? `：${detail}` : ''}`, response.status)
    }
  }

  /** 读取云端歌单文件；文件还不存在时返回 null（首次同步） */
  async getRemote(): Promise<{ data: SyncFile, sha: string } | null> {
    let response: Response
    try {
      response = await fetch(this.fileUrl, { headers: this.headers() })
    } catch (err: any) {
      throw new GitHubError(`网络请求失败：${err?.message ?? '请检查网络或代理'}`)
    }

    if (response.status === 404) return null
    if (!response.ok) throw await this.explain(response)

    const result = await response.json() as { content?: string, sha?: string, encoding?: string }
    if (!result?.content || !result.sha) throw new GitHubError('云端文件不完整，缺少内容或 SHA')

    let parsed: unknown
    try {
      parsed = JSON.parse(decodeBase64(result.content))
    } catch {
      throw new GitHubError('云端文件不是合法 JSON，请检查文件是否被手动改坏')
    }

    return { data: normalizeSyncFile(parsed), sha: result.sha }
  }

  /** 上传（覆盖）云端歌单；已有文件必须带 SHA，否则 GitHub 会拒绝 */
  async upload(data: SyncFile, currentSha?: string): Promise<SyncFile> {
    const updated: SyncFile = {
      ...data,
      format: SYNC_FILE_FORMAT,
      updatedAt: new Date().toISOString(),
    }

    const body: Record<string, unknown> = {
      message: 'Update music playlists',
      content: encodeBase64(JSON.stringify(updated, null, 2)),
    }
    if (currentSha) body.sha = currentSha

    let response: Response
    try {
      response = await fetch(this.fileUrl, {
        method: 'PUT',
        headers: this.headers(),
        body: JSON.stringify(body),
      })
    } catch (err: any) {
      throw new GitHubError(`上传失败：${err?.message ?? '请检查网络'}`)
    }

    if (!response.ok) throw await this.explain(response)
    return updated
  }

  /** 令牌 / 仓库是否可用：只读一次仓库信息，不碰歌单文件 */
  async testAccess(): Promise<{ name: string, private: boolean }> {
    let response: Response
    try {
      response = await fetch(`${API}/repos/${this.owner}/${this.repo}`, { headers: this.headers() })
    } catch (err: any) {
      throw new GitHubError(`网络请求失败：${err?.message ?? '请检查网络或代理'}`)
    }
    if (!response.ok) throw await this.explain(response)
    const repo = await response.json() as { full_name?: string, private?: boolean }
    return { name: repo.full_name ?? `${this.owner}/${this.repo}`, private: !!repo.private }
  }
}

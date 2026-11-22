// 修补依赖源码以使构建的依赖恢复正常工作

const fs = require('node:fs')
const path = require('node:path')

const rootPath = path.join(__dirname, './')

const patchs = [
]

/**
 * react-native-track-player 是从 GitHub commit 安装的 git 依赖，
 * patch-package 没法给它生成稳定基线（会卡在重新拉取仓库），
 * 所以这里改用「快照覆盖」：把定制过的源码按原相对路径存一份，
 * 每次 postinstall 覆盖回 node_modules。
 *
 * 这样 npm install / 重装依赖后，通知栏自定义按钮
 * （喜欢 / 桌面歌词 / 歌词锁定）和对应的 drawable 不会丢失。
 * 如果以后升级 track-player，请同步更新 patches/track-player 下的快照。
 */
const TRACK_PLAYER_SNAPSHOT = path.join(rootPath, 'patches/track-player')
const TRACK_PLAYER_TARGET = path.join(rootPath, 'node_modules/react-native-track-player')

const listFiles = (dir, root) => {
  const result = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...listFiles(full, root))
    else result.push(path.relative(root, full))
  }
  return result
}

const restoreTrackPlayer = () => {
  if (!fs.existsSync(TRACK_PLAYER_SNAPSHOT)) return
  const files = listFiles(TRACK_PLAYER_SNAPSHOT, TRACK_PLAYER_SNAPSHOT)
  for (const rel of files) {
    const from = path.join(TRACK_PLAYER_SNAPSHOT, rel)
    const to = path.join(TRACK_PLAYER_TARGET, rel)
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(from, to)
  }
  console.log(`Restored ${files.length} customized react-native-track-player files.`)
}

;(async() => {
  for (const [filePath, fromStr, toStr] of patchs) {
    console.log(`Patching ${filePath.replace(rootPath, '')}`)
    try {
      const file = (await fs.promises.readFile(filePath)).toString()
      await fs.promises.writeFile(filePath, file.replace(fromStr, toStr))
    } catch (err) {
      console.error(`Patch ${filePath.replace(rootPath, '')} failed: ${err.message}`)
    }
  }
  try {
    restoreTrackPlayer()
  } catch (err) {
    console.error(`Restore react-native-track-player failed: ${err.message}`)
  }
  console.log('\nDependencies patch finished.\n')
})()

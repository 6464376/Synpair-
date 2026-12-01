/**
 * 逐字歌词（lxlyric）解析
 *
 * lxlyric 行格式（由 musicSdk 各源生成，参考 tx/lyric.js）：
 *   [mm:ss.xxx]<start,dur>字<start,dur>字...
 * 行头是标准 LRC 时间（该行起始的绝对时间），
 * 每个词的 <start,dur> 是相对行首的毫秒偏移与持续时长。
 */

export interface LyricWordSeg {
  text: string
  /** 相对行首的毫秒偏移 */
  start: number
  /** 持续时长（ms） */
  dur: number
}

export interface LyricWordLine {
  /** 行首绝对时间（ms） */
  time: number
  words: LyricWordSeg[]
}

export interface WordUnit {
  text: string
  /** 该字/词的绝对开始时间（ms） */
  time: number
  /** 持续时长（ms） */
  duration: number
}

/** 把逐字行转换成带绝对时间的渲染单元（供平滑逐字歌词组件使用） */
export const buildWordUnits = (line: LyricWordLine): WordUnit[] => line.words.map(word => ({
  text: word.text,
  time: line.time + word.start,
  duration: Math.max(1, word.dur),
}))

const lineTimeRxp = /^\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/

export const parseLxLyric = (lxlyric: string): LyricWordLine[] => {
  if (!lxlyric) return []
  const lines: LyricWordLine[] = []
  for (const rawLine of lxlyric.split('\n')) {
    const line = rawLine.replace(/\r/g, '')
    const m = lineTimeRxp.exec(line)
    if (!m) continue
    const msPart = (m[3] ?? '0').padEnd(3, '0')
    const time = (parseInt(m[1]) * 60 + parseInt(m[2])) * 1000 + parseInt(msPart)

    const rest = line.slice(m[0].length)
    if (!rest) continue

    // 按 <start,dur> 拆词：[前导文本, s1, d1, text1, s2, d2, text2, ...]
    const parts = rest.split(/<(\d+),(\d+)>/)
    const words: LyricWordSeg[] = []
    // 首个没有时间标签的前导文本（罕见），跟随行首立即显示
    if (parts[0]) words.push({ text: parts[0], start: 0, dur: 400 })
    for (let i = 1; i + 2 < parts.length; i += 3) {
      const text = parts[i + 2]
      if (!text) continue
      words.push({ text, start: parseInt(parts[i]), dur: parseInt(parts[i + 1]) })
    }
    if (words.length) lines.push({ time, words })
  }
  // 行首时间排序，保证二分/顺序扫描正确
  lines.sort((a, b) => a.time - b.time)
  return lines
}

/**
 * 找到与歌词行（来自 lrc-file-parser）时间最接近的逐字行
 */
export const findWordLine = (wordLines: LyricWordLine[], time: number): LyricWordLine | null => {
  if (!wordLines.length) return null
  // 线性扫描足够：歌词行数量有限，且 LrcLine 渲染时只调用一次
  let best: LyricWordLine | null = null
  let bestDiff = Infinity
  for (const l of wordLines) {
    const diff = Math.abs(l.time - time)
    if (diff < bestDiff) {
      bestDiff = diff
      best = l
    }
    if (l.time > time + 1500) break
  }
  return bestDiff <= 1200 ? best : null
}

/**
 * 计算当前已唱完的字符数（卡拉OK染色分界点）
 * @param words 词段（相对行首时间）
 * @param pos 行内毫秒偏移
 */
export const getSungCount = (words: LyricWordSeg[], pos: number): number => {
  let count = 0
  for (const w of words) {
    if (pos >= w.start + w.dur) {
      count += w.text.length
    } else if (pos > w.start) {
      // 当前词唱到一半：按比例取整到字符（无逐字符时间时做线性插值）
      const progress = (pos - w.start) / Math.max(w.dur, 1)
      count += Math.floor(w.text.length * progress)
      break
    } else {
      break
    }
  }
  return count
}

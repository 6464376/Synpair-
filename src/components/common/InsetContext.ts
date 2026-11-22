import { createContext } from 'react'

/**
 * 内容是否已经处在「自带内边距的卡片」里。
 *
 * 二级页的分组卡片统一提供 16 的水平内边距，卡片内的行组件（开关行、输入行、小标题）
 * 只需负责内容排布，不再自带左右缩进，避免出现「卡片内又缩进一层」的错位。
 */
export default createContext(false)

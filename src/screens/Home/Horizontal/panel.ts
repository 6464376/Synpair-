import { createContext, useContext } from 'react'

/**
 * 横屏内容面板的实测宽度。
 *
 * 横屏时内容不是整屏宽（左边还有侧栏 + 各处边距），页面里如果继续用
 * `window.width` 算卡片尺寸，卡片会按整块屏幕算宽、撑出面板被裁掉。
 * 这里由 Horizontal 外壳量一次面板宽度传下去，页面优先用它。
 */
export const PanelWidthContext = createContext(0)

export const usePanelWidth = () => useContext(PanelWidthContext)

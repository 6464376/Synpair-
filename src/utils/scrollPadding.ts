import { useWindowSize } from '@/utils/hooks'
import { isHorizontalMode } from '@/utils/tools'

/**
 * 竖屏列表底部滚动留白。
 * 悬浮播放条 / Dock 会盖住列表底部，所以留出约半个屏幕的空白，
 * 让最后一项内容能停在屏幕中部偏上，不被遮挡。
 */
export const BOTTOM_SCROLL_PADDING = 420

/**
 * 横屏底部留白。
 * 横屏的播放条已经改成面板内「正常流」停靠，内容区本来就让出了它的高度，
 * 再用 420 会滚出一大片空白，这里只留一点收尾间距。
 */
export const HORIZONTAL_BOTTOM_PADDING = 24

/** 按当前屏幕方向取底部留白 */
export const useBottomScrollPadding = () => {
  const { width, height } = useWindowSize()
  return isHorizontalMode(width, height) ? HORIZONTAL_BOTTOM_PADDING : BOTTOM_SCROLL_PADDING
}

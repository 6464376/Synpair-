import { useMemo, useRef, useImperativeHandle, forwardRef, useState } from 'react'
import { useI18n } from '@/lang'
import MiniSheet, { type MiniSheetItem } from '@/components/common/MiniSheet'
import { type Position } from '@/components/common/Menu'

export interface SelectInfo {
  listId: string
  name: string
  index: number
}
const initSelectInfo = {}

export interface ListMenuProps {
  onPlay: (selectInfo: SelectInfo) => void
  onCollect: (selectInfo: SelectInfo) => void
  onHideMenu: () => void
}
export interface ListMenuType {
  show: (selectInfo: SelectInfo, position: Position) => void
}

export type {
  Position,
}

export default forwardRef<ListMenuType, ListMenuProps>((props, ref) => {
  const t = useI18n()
  const [visible, setVisible] = useState(false)
  const selectInfoRef = useRef<SelectInfo>(initSelectInfo as SelectInfo)

  useImperativeHandle(ref, () => ({
    show(selectInfo) {
      selectInfoRef.current = selectInfo
      setVisible(true)
    },
  }))

  const menus = useMemo(() => {
    return [
      { action: 'play', label: t('play') },
      { action: 'collect', label: t('collect') },
    ] as const
  }, [t])

  const handleMenuPress = ({ action }: { action: string }) => {
    const selectInfo = selectInfoRef.current
    switch (action) {
      case 'play':
        props.onPlay(selectInfo)
        break
      case 'collect':
        props.onCollect(selectInfo)
        break
      default:
        break
    }
  }

  const sheetItems = useMemo<MiniSheetItem[]>(() => menus.map(menu => ({
    key: menu.action,
    label: menu.label,
    icon: menu.action == 'play' ? 'play' : 'love',
  })), [menus])

  return (
    <MiniSheet
      visible={visible}
      title={selectInfoRef.current.name}
      items={sheetItems}
      onSelect={item => { handleMenuPress({ action: item.key }) }}
      onHide={() => { setVisible(false); props.onHideMenu() }}
    />
  )
})


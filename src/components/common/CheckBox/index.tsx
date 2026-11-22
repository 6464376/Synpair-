import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { View, TouchableOpacity } from 'react-native'
import Checkbox from './Checkbox'
import Switch from './Switch'
import Radio from './Radio'

import { createStyle, tipDialog } from '@/utils/tools'
import { scaleSizeH, scaleSizeW } from '@/utils/pixelRatio'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import InsetContext from '../InsetContext'
import Text from '../Text'
import { Icon } from '../Icon'

export interface CheckBoxProps {
  check: boolean
  label?: string
  children?: React.ReactNode
  onChange: (check: boolean) => void
  disabled?: boolean
  need?: boolean
  size?: number
  marginRight?: number
  marginBottom?: number

  helpTitle?: string
  helpDesc?: string

  /**
   * 右侧控件形态
   * - switch：布尔开关（默认，无 need 时）
   * - radio：单选圆点（默认，有 need 时）
   * - checkbox：方形复选框（需要多选语义时手动指定）
   */
  variant?: 'switch' | 'radio' | 'checkbox'
}

export default ({ check, label, children, onChange, helpTitle, helpDesc, disabled = false, need = false, marginRight = 0, marginBottom = 0, size = 1, variant }: CheckBoxProps) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const inCard = useContext(InsetContext)
  const [isDisabled, setDisabled] = useState(false)
  const tintColors = {
    true: theme['c-primary'],
    false: theme['c-600'],
  }
  const disabledTintColors = {
    true: theme['c-primary-alpha-600'],
    false: theme['c-400'],
  }

  useEffect(() => {
    if (need) {
      if (check) {
        if (!isDisabled) setDisabled(true)
      } else {
        if (isDisabled) setDisabled(false)
      }
    } else {
      isDisabled && setDisabled(false)
    }
  }, [check, need, isDisabled])

  const handleLabelPress = useCallback(() => {
    if (isDisabled) return
    onChange?.(!check)
  }, [isDisabled, onChange, check])

  const helpComponent = useMemo(() => {
    const handleShowHelp = () => {
      void tipDialog({
        title: helpTitle ?? '',
        message: helpDesc,
        btnText: global.i18n.t('understand'),
      })
    }
    return (helpTitle ?? helpDesc) ? (
      <TouchableOpacity style={styles.helpBtn} onPress={handleShowHelp}>
        <Icon size={15 * size} name="help" />
      </TouchableOpacity>
    ) : null
  }, [helpTitle, helpDesc, size])

  const contentStyle = {
    ...styles.content,
    ...(inCard ? styles.contentInCard : null),
    marginBottom: scaleSizeH(marginBottom),
  }
  const labelStyle = { ...styles.label, marginRight: scaleSizeW(marginRight) }

  const control = variant ?? (need ? 'radio' : 'switch')
  const isInactive = disabled || isDisabled
  const controlColors = isInactive ? disabledTintColors : tintColors

  const renderControl = () => {
    if (control === 'checkbox') {
      return <Checkbox status={check ? 'checked' : 'unchecked'} disabled={isInactive} tintColors={controlColors} size={size} />
    }
    if (control === 'radio') {
      return <Radio checked={check} disabled={isInactive} size={size} tintColors={controlColors} />
    }
    return (
      <Switch
        checked={check}
        disabled={isInactive}
        size={size}
        tintColors={{
          true: controlColors.true,
          false: isInactive ? c.fill2 : c.switchOff,
        }}
      />
    )
  }
  const controlComponent = renderControl()

  return (
    disabled
      ? (
          <View style={contentStyle}>
            <View style={labelStyle}>{label ? <Text style={styles.name} color={theme['c-500']} size={15 * size}>{label}</Text> : children}</View>
            {helpComponent}
            {controlComponent}
          </View>
        )
      : (
          <TouchableOpacity
            style={contentStyle}
            activeOpacity={0.55}
            disabled={isDisabled}
            onPress={handleLabelPress}
            accessibilityRole="switch"
            accessibilityState={{ checked: check, disabled: isDisabled }}
          >
            <View style={labelStyle}>
              {label ? <Text style={styles.name} size={15 * size}>{label}</Text> : children}
            </View>
            {helpComponent}
            <View pointerEvents="none">
              {controlComponent}
            </View>
          </TouchableOpacity>
        )
  )
}

const styles = createStyle({
  content: {
    flexGrow: 0,
    flexShrink: 1,
    marginRight: 0,
    alignItems: 'center',
    justifyContent: 'space-between',
    flexDirection: 'row',
    minHeight: 52,
    paddingLeft: 16,
    paddingRight: 15,
  },
  // 卡片内：左右缩进由卡片统一提供
  contentInCard: {
    paddingLeft: 0,
    paddingRight: 0,
  },
  checkbox: {
    flex: 0,
    // backgroundColor: 'rgba(0,0,0,0.2)',
  },
  label: {
    flexGrow: 1,
    flexShrink: 1,
    justifyContent: 'center',
    paddingRight: 12,
    paddingVertical: 10,
  },
  name: {
    letterSpacing: 0.2,
  },
  helpBtn: {
    // backgroundColor: 'rgba(0, 0, 0, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
})

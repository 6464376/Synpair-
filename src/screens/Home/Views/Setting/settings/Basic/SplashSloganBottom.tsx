import { memo, useCallback } from 'react'
import { TouchableOpacity, View } from 'react-native'

import { Block } from '../../components/Controls'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'

const MIN = 0
const MAX = 60
const STEP = 1

/**
 * 开屏 Slogan 垂直位置（距屏幕底部百分比）精确控制。
 * 左侧标题 + 右侧「− 数值 ＋」步进按钮，点击一下精确 ±1%，
 * 数值实时写入设置并持久化，开屏页据此定位 slogan。
 */
export default memo(() => {
  const t = useI18n()
  const c = useParallaxColors()
  const raw = useSettingValue('common.splashSloganBottom')
  const bottom = Number.isFinite(Number(raw)) ? Math.min(MAX, Math.max(MIN, Math.round(Number(raw)))) : 25

  const adjust = useCallback((delta: number) => {
    const next = Math.min(MAX, Math.max(MIN, bottom + delta))
    updateSetting({ 'common.splashSloganBottom': next })
  }, [bottom])

  return (
    <Block style={styles.block}>
      <View style={styles.row}>
        <View style={styles.textWrap}>
          <Text size={14.5} color={c.label} style={styles.label}>{t('setting_basic_splash_slogan_bottom')}</Text>
          <Text size={11} color={c.label3} style={styles.desc}>数值越大越靠上，可精确到 1%</Text>
        </View>
        <View style={styles.stepper}>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: c.fill, borderColor: c.separator }]}
            activeOpacity={0.6}
            onPress={() => { adjust(-STEP) }}
            disabled={bottom <= MIN}
            accessibilityLabel="Slogan 位置上移"
          >
            <Text size={16} color={bottom <= MIN ? c.label3 : c.label} style={styles.btnText}>−</Text>
          </TouchableOpacity>
          <Text size={14.5} color={c.accentText} style={styles.value}>{bottom}%</Text>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: c.fill, borderColor: c.separator }]}
            activeOpacity={0.6}
            onPress={() => { adjust(STEP) }}
            disabled={bottom >= MAX}
            accessibilityLabel="Slogan 位置下移"
          >
            <Text size={16} color={bottom >= MAX ? c.label3 : c.label} style={styles.btnText}>＋</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Block>
  )
})

const styles = createStyle({
  block: {
    paddingVertical: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  textWrap: {
    flex: 1,
    paddingRight: 8,
  },
  label: {
    letterSpacing: 0.1,
  },
  desc: {
    marginTop: 3,
    lineHeight: 15,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontWeight: '700',
    lineHeight: 20,
    includeFontPadding: false,
  },
  value: {
    minWidth: 42,
    textAlign: 'center',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
})

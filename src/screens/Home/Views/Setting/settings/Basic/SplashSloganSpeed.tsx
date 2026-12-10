import { memo, useCallback } from 'react'
import { TouchableOpacity, View } from 'react-native'

import { Block } from '../../components/Controls'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'

const MIN = 50
const MAX = 200
const STEP = 10

/**
 * 开屏 Slogan 逐字浮现速度。
 * 存百分比整数（100 = 1.0×），±0.1× 一档，写入设置后由 SplashSlogan 读取并
 * 同时缩放「逐字错峰 / 单字淡入 / 整屏停留」，保证长文案的时长仍以文案长度为准。
 */
export default memo(() => {
  const t = useI18n()
  const c = useParallaxColors()
  const raw = Number(useSettingValue('common.splashSloganSpeed'))
  const speed = Number.isFinite(raw) && raw > 0
    ? Math.min(MAX, Math.max(MIN, Math.round(raw)))
    : 100

  const adjust = useCallback((delta: number) => {
    const next = Math.min(MAX, Math.max(MIN, speed + delta))
    updateSetting({ 'common.splashSloganSpeed': next })
  }, [speed])

  return (
    <Block style={styles.block}>
      <View style={styles.row}>
        <View style={styles.textWrap}>
          <Text size={14.5} color={c.label} style={styles.label}>{t('setting_basic_splash_slogan_speed')}</Text>
          <Text size={11} color={c.label3} style={styles.desc}>数值越大逐字越快，整屏停留也会相应缩短</Text>
        </View>
        <View style={styles.stepper}>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: c.fill, borderColor: c.separator }]}
            activeOpacity={0.6}
            onPress={() => { adjust(-STEP) }}
            disabled={speed <= MIN}
            accessibilityLabel="Slogan 速度减慢"
          >
            <Text size={16} color={speed <= MIN ? c.label3 : c.label} style={styles.btnText}>−</Text>
          </TouchableOpacity>
          <Text size={14.5} color={c.accentText} style={styles.value}>{(speed / 100).toFixed(1)}×</Text>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: c.fill, borderColor: c.separator }]}
            activeOpacity={0.6}
            onPress={() => { adjust(STEP) }}
            disabled={speed >= MAX}
            accessibilityLabel="Slogan 速度加快"
          >
            <Text size={16} color={speed >= MAX ? c.label3 : c.label} style={styles.btnText}>＋</Text>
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
    minWidth: 48,
    textAlign: 'center',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
})

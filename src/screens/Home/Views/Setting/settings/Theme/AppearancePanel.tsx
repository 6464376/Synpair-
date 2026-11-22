import { memo, useCallback, useMemo } from 'react'
import { View } from 'react-native'

import Section from '../../components/Section'
import { Block, Chips, Note, SliderRow } from '../../components/Controls'
import Text from '@/components/common/Text'
import CheckBox from '@/components/common/CheckBox'
import CustomThemePanel from './CustomThemePanel'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { useFontSize } from '@/store/common/hook'
import { setFontSize, updateSetting } from '@/core/common'
import { setLanguage, useI18n, langList } from '@/lang'
import { applyTheme } from '@/core/theme'
import { getTheme } from '@/theme/themes'
import themeState from '@/store/theme/state'
import settingState from '@/store/setting/state'
import { createStyle, getIsSupportedAutoTheme } from '@/utils/tools'

const isSupportedAutoTheme = getIsSupportedAutoTheme()

const FONT_SIZES = [
  { value: 0.8, key: 'setting_basic_font_size_80' },
  { value: 0.9, key: 'setting_basic_font_size_90' },
  { value: 1, key: 'setting_basic_font_size_100' },
  { value: 1.1, key: 'setting_basic_font_size_110' },
  { value: 1.2, key: 'setting_basic_font_size_120' },
  { value: 1.3, key: 'setting_basic_font_size_130' },
] as const

type FontScale = typeof FONT_SIZES[number]['value']

/** 主题附带开关：跟随系统 / 隐藏暗色背景 / 动态背景 / 字体阴影 */
const ThemeSwitches = () => {
  const t = useI18n()
  const isAutoTheme = useSettingValue('common.isAutoTheme')
  const isHideBgDark = useSettingValue('theme.hideBgDark')
  const isDynamicBg = useSettingValue('theme.dynamicBg')
  const dynamicBgIntensity = useSettingValue('theme.dynamicBgIntensity')
  const isFontShadow = useSettingValue('theme.fontShadow')

  const handleAutoTheme = useCallback((enable: boolean) => {
    updateSetting({ 'common.isAutoTheme': enable })
    void getTheme().then(nextTheme => {
      if (nextTheme.id == themeState.theme.id) return
      applyTheme(nextTheme)
    })
  }, [])

  const handleHideBgDark = useCallback((enable: boolean) => {
    updateSetting({ 'theme.hideBgDark': enable })
    void getTheme().then(nextTheme => {
      if (!nextTheme.isDark && !settingState.setting['common.isAutoTheme']) return
      applyTheme(nextTheme)
    })
  }, [])

  const handleDynamicBg = useCallback((enable: boolean) => {
    updateSetting({ 'theme.dynamicBg': enable })
  }, [])

  const handleFontShadow = useCallback((enable: boolean) => {
    updateSetting({ 'theme.fontShadow': enable })
  }, [])

  return (
    <>
      {isSupportedAutoTheme
        ? <CheckBox check={isAutoTheme} label={t('setting_basic_theme_auto_theme')} onChange={handleAutoTheme} />
        : null}
      <CheckBox check={isHideBgDark} label={t('setting_basic_theme_hide_bg_dark')} onChange={handleHideBgDark} />
      <CheckBox check={isDynamicBg} label={t('setting_basic_theme_dynamic_bg')} onChange={handleDynamicBg} />
      {isDynamicBg
        ? (
            <Block>
              <SliderRow
                label="动态背景强度"
                value={Number(dynamicBgIntensity) || 50}
                min={0}
                max={100}
                step={5}
                suffix="%"
                onComplete={value => { updateSetting({ 'theme.dynamicBgIntensity': value }) }}
              />
              <Note>数值越大，专辑封面越清晰、遮罩越淡；两侧加减号可一次微调 5%。关闭动态背景时此项不生效。</Note>
            </Block>
          )
        : null}
      <CheckBox check={isFontShadow} label={t('setting_basic_theme_font_shadow')} onChange={handleFontShadow} />
    </>
  )
}

/** 字号：实时预览 + 胶囊选择 */
const FontSection = () => {
  const t = useI18n()
  const c = useParallaxColors()
  const fontSize = useFontSize()

  const options = useMemo(() => FONT_SIZES.map(item => ({
    value: String(item.value),
    label: t(item.key),
  })), [t])

  return (
    <Section title={t('setting_basic_font_size')}>
      <Block>
        <View style={[styles.preview, { backgroundColor: c.fill }]}>
          <Text size={13 * fontSize} color={c.label} style={styles.previewText}>
            晚风吹过旧街角
          </Text>
          <Text size={11 * fontSize} color={c.label2} style={styles.previewSub}>
            把心事轻轻放好
          </Text>
        </View>
      </Block>
      <Block style={styles.fontChips}>
        <Chips
          options={options}
          value={String(fontSize)}
          onChange={value => { setFontSize(Number(value) as FontScale) }}
          style={styles.noPad}
        />
      </Block>
    </Section>
  )
}

/** 语言 */
const LanguageSection = () => {
  const t = useI18n()
  const langId = useSettingValue('common.langId')

  const options = useMemo(() => langList.map(({ locale, name }) => ({
    value: locale,
    label: name,
  })), [])

  return (
    <Section title={t('setting_basic_lang')}>
      <Block>
        <Chips
          options={options}
          value={String(langId)}
          onChange={value => { setLanguage(value as typeof langList[number]['locale']) }}
          style={styles.noPad}
        />
        <Note>切换语言后部分界面需要重新进入才会刷新。</Note>
      </Block>
    </Section>
  )
}

export default memo(() => (
  <>
    <Section title="主题">
      <Block style={styles.themeBlock}>
        <CustomThemePanel />
      </Block>
    </Section>
    <Section title="显示">
      <ThemeSwitches />
    </Section>
    <FontSection />
    <LanguageSection />
  </>
))

const styles = createStyle({
  themeBlock: {
    paddingVertical: 14,
  },
  preview: {
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  previewText: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  previewSub: {
    marginTop: 6,
  },
  fontChips: {
    paddingTop: 0,
    paddingBottom: 14,
  },
  noPad: {
    paddingVertical: 0,
  },
})

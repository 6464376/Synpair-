import { memo } from 'react'

import CheckBoxItem from '../../components/CheckBoxItem'
import { Block, Chips, Note, SliderRow } from '../../components/Controls'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'

/**
 * 从旧「基本设置」里收拢进来的散项，统一成新卡片风格：
 * 抽屉弹出方向 / 分享方式 / 来源名称 / 播放条底部间距 / 返回·退出按钮 / 玻璃模糊模式。
 */

/** 导航、收藏列表弹出方向 */
export const DrawerLayoutPosition = memo(() => {
  const t = useI18n()
  const val = useSettingValue('common.drawerLayoutPosition')
  return (
    <Block>
      <Chips
        options={[
          { value: 'left', label: t('setting_basic_drawer_layout_position_left') },
          { value: 'right', label: t('setting_basic_drawer_layout_position_right') },
        ]}
        value={String(val ?? 'left')}
        onChange={v => { updateSetting({ 'common.drawerLayoutPosition': v as any }) }}
        style={styles.chips}
      />
    </Block>
  )
})

/** 分享方式 */
export const ShareType = memo(() => {
  const t = useI18n()
  const val = useSettingValue('common.shareType')
  return (
    <Block>
      <Chips
        options={[
          { value: 'system', label: t('setting_basic_share_type_system') },
          { value: 'clipboard', label: t('setting_basic_share_type_clipboard') },
        ]}
        value={String(val ?? 'system')}
        onChange={v => { updateSetting({ 'common.shareType': v as any }) }}
        style={styles.chips}
      />
    </Block>
  )
})

/** 歌曲来源名称：别名 / 原名 */
export const SourceName = memo(() => {
  const t = useI18n()
  const val = useSettingValue('common.sourceNameType')
  return (
    <Block>
      <Chips
        options={[
          { value: 'alias', label: t('setting_basic_sourcename_alias') },
          { value: 'real', label: t('setting_basic_sourcename_real') },
        ]}
        value={String(val ?? 'alias')}
        onChange={v => { updateSetting({ 'common.sourceNameType': v as any }) }}
        style={styles.chips}
      />
      <Note>{t('setting_basic_sourcename_title')}：列表里的歌曲来源用别名还是平台原名显示。</Note>
    </Block>
  )
})

/** 播放条与底部间距 */
export const PlayBarBottomGap = memo(() => {
  const t = useI18n()
  const gap = Number(useSettingValue('common.playBarBottomGap') ?? 6)
  return (
    <Block>
      <SliderRow
        label={t('setting_basic_play_bar_bottom_gap')}
        value={gap}
        min={0}
        max={60}
        step={1}
        suffix=" px"
        onComplete={v => { updateSetting({ 'common.playBarBottomGap': Math.round(v) }) }}
      />
    </Block>
  )
})

/** 返回桌面 / 退出应用按钮 */
export const NavButtons = memo(() => {
  const t = useI18n()
  const showBack = useSettingValue('common.showBackBtn')
  const showExit = useSettingValue('common.showExitBtn')
  return (
    <>
      <CheckBoxItem
        check={showBack}
        label={t('setting_basic_show_back_btn')}
        onChange={v => { updateSetting({ 'common.showBackBtn': v }) }}
      />
      <CheckBoxItem
        check={showExit}
        label={t('setting_basic_show_exit_btn')}
        onChange={v => { updateSetting({ 'common.showExitBtn': v }) }}
      />
    </>
  )
})

/** 玻璃模糊模式：纯透明 / 真毛玻璃 / 模拟磨砂 */
export const GlassBlurMode = memo(() => {
  const t = useI18n()
  const val = useSettingValue('common.glassBlur')
  return (
    <Block>
      <Chips
        options={[
          { value: 'none', label: t('setting_basic_glass_blur_none') },
          { value: 'blur', label: t('setting_basic_glass_blur_blur') },
          { value: 'frosted', label: t('setting_basic_glass_blur_frosted') },
        ]}
        value={String(val ?? 'frosted')}
        onChange={v => { updateSetting({ 'common.glassBlur': v as any }) }}
        style={styles.chips}
      />
    </Block>
  )
})

const styles = createStyle({
  chips: {
    paddingTop: 0,
    paddingBottom: 0,
  },
})

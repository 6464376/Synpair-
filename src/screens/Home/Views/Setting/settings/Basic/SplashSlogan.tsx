import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { memo } from 'react'
import { useSettingValue } from '@/store/setting/hook'

import CheckBoxItem from '../../components/CheckBoxItem'

export default memo(() => {
  const t = useI18n()
  const showSlogan = useSettingValue('common.showSplashSlogan')

  const setShowSlogan = (show: boolean) => {
    updateSetting({ 'common.showSplashSlogan': show })
  }

  return (
    <CheckBoxItem check={showSlogan} label={t('setting_basic_splash_slogan')} onChange={setShowSlogan} />
  )
})

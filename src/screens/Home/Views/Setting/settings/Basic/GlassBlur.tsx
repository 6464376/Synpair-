import { memo, useMemo } from 'react'

import { StyleSheet, View } from 'react-native'

import SubTitle from '../../components/SubTitle'
import CheckBox from '@/components/common/CheckBox'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'

type GlassBlur = LX.AppSetting['common.glassBlur']

const setGlassBlur = (blur: GlassBlur) => {
  updateSetting({ 'common.glassBlur': blur })
}

const useActive = (blur: GlassBlur) => {
  const glassBlur = useSettingValue('common.glassBlur')
  const isActive = useMemo(() => glassBlur == blur, [glassBlur, blur])
  return isActive
}

const Item = ({ id, name }: {
  id: GlassBlur
  name: string
}) => {
  const isActive = useActive(id)
  return <CheckBox marginBottom={3} check={isActive} label={name} onChange={() => { setGlassBlur(id) }} need />
}

export default memo(() => {
  const t = useI18n()
  const list = useMemo(() => {
    return [
      {
        id: 'none',
        name: t('setting_basic_glass_blur_none'),
      },
      {
        id: 'blur',
        name: t('setting_basic_glass_blur_blur'),
      },
      {
        id: 'frosted',
        name: t('setting_basic_glass_blur_frosted'),
      },
    ] as const
  }, [t])

  return (
    <SubTitle title={t('setting_basic_glass_blur')}>
      <View style={styles.list}>
        {
          list.map(({ id, name }) => <Item name={name} id={id} key={id} />)
        }
      </View>
    </SubTitle>
  )
})

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
})

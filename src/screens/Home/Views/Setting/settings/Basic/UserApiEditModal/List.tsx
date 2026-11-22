import { useCallback } from 'react'
import Text from '@/components/common/Text'
import { StyleSheet, View, TouchableOpacity, ScrollView } from 'react-native'
import { confirmDialog, createStyle } from '@/utils/tools'
import { useI18n } from '@/lang'
import { useUserApiList, state as userApiState } from '@/store/userApi'
import { useSettingValue } from '@/store/setting/hook'
import { removeUserApi, setUserApiAllowShowUpdateAlert } from '@/core/userApi'
import { Icon } from '@/components/common/Icon'
import settingState from '@/store/setting/state'
import apiSourceInfo from '@/utils/musicSdk/api-source-info'
import { setApiSource } from '@/core/apiSource'
import { useParallaxColors } from '@/theme/parallaxColors'
import Switch from '@/components/common/CheckBox/Switch'

const formatVersionName = (version: string) => {
  return /^\d/.test(version) ? `v${version}` : version
}

const ListItem = ({ item, activeId, onRemove, onChangeAllowShowUpdateAlert }: {
  item: LX.UserApi.UserApiInfo
  activeId: string
  onRemove: (id: string, name: string) => void
  onChangeAllowShowUpdateAlert: (id: string, enabled: boolean) => void
}) => {
  const c = useParallaxColors()
  const t = useI18n()
  const active = activeId == item.id
  const changeAllowShowUpdateAlert = () => {
    onChangeAllowShowUpdateAlert(item.id, !item.allowShowUpdateAlert)
  }
  const handleRemove = () => {
    onRemove(item.id, item.name)
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: active ? c.accentSoft : c.fill,
          borderColor: active ? c.accent : c.glassBorderSoft,
        },
      ]}
    >
      <View style={styles.cardHead}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <View style={styles.nameRow}>
            {active ? <View style={[styles.dot, { backgroundColor: c.accent }]} /> : null}
            <Text size={14.5} color={active ? c.accentText : c.label} style={styles.name} numberOfLines={1}>{item.name}</Text>
            {item.version ? <Text size={10.5} color={c.label3} style={styles.meta}>{formatVersionName(item.version)}</Text> : null}
          </View>
          {item.author ? <Text size={11} color={c.label3} style={styles.author} numberOfLines={1}>{item.author}</Text> : null}
        </View>
        <TouchableOpacity
          style={[styles.removeBtn, { backgroundColor: c.fill2 }]}
          activeOpacity={0.6}
          onPress={handleRemove}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="删除这个音源"
        >
          <Icon name="close" size={10} color={c.label2} />
        </TouchableOpacity>
      </View>

      {item.description ? <Text size={11.5} color={c.label2} style={styles.desc}>{item.description}</Text> : null}

      <TouchableOpacity style={styles.switchRow} activeOpacity={0.75} onPress={changeAllowShowUpdateAlert}>
        <Text size={11.5} color={c.label2} style={{ flex: 1 }}>{t('user_api_allow_show_update_alert')}</Text>
        <Switch checked={item.allowShowUpdateAlert} size={0.66} tintColors={{ true: c.accent, false: c.switchOff }} />
      </TouchableOpacity>
    </View>
  )
}

export default () => {
  const userApiList = useUserApiList()
  const apiSource = useSettingValue('common.apiSource')
  const c = useParallaxColors()
  const t = useI18n()

  const handleRemove = useCallback(async(id: string, name: string) => {
    const confirm = await confirmDialog({
      title: '删除音源',
      message: global.i18n.t('user_api_remove_tip', { name }),
      cancelButtonText: global.i18n.t('cancel_button_text_2'),
      confirmButtonText: global.i18n.t('confirm_button_text'),
      danger: true,
    })
    if (!confirm) return
    void removeUserApi([id]).finally(() => {
      if (settingState.setting['common.apiSource'] == id) {
        let backApiId = apiSourceInfo.find(api => !api.disabled)?.id
        if (!backApiId) backApiId = userApiState.list[0]?.id
        setApiSource(backApiId ?? '')
      }
    })
  }, [])
  const handleChangeAllowShowUpdateAlert = useCallback((id: string, enabled: boolean) => {
    void setUserApiAllowShowUpdateAlert(id, enabled)
  }, [])

  return (
    <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps={'always'}>
      <View onStartShouldSetResponder={() => true}>
        {
          userApiList.length
            ? userApiList.map((item) => {
              return (
                <ListItem
                  key={item.id}
                  item={item}
                  activeId={apiSource}
                  onRemove={handleRemove}
                  onChangeAllowShowUpdateAlert={handleChangeAllowShowUpdateAlert}
                />
              )
            })
            : <Text style={styles.tipText} size={12.5} color={c.label3}>{t('user_api_empty')}</Text>
        }
      </View>
    </ScrollView>
  )
}


const styles = createStyle({
  scrollView: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 9,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  name: {
    fontWeight: '700',
    flexShrink: 1,
  },
  meta: {
    marginLeft: 2,
  },
  author: {
    marginTop: 2,
  },
  desc: {
    marginTop: 6,
    lineHeight: 16,
  },
  removeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  tipText: {
    textAlign: 'center',
    marginTop: 28,
    marginBottom: 22,
  },
})

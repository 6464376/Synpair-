import { useCallback, useRef, useState } from 'react'
import Text from '@/components/common/Text'
import { ActivityIndicator, StyleSheet, View, TouchableOpacity, ScrollView } from 'react-native'
import { confirmDialog, createStyle, toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import { useUserApiList, state as userApiState } from '@/store/userApi'
import { useSettingValue } from '@/store/setting/hook'
import { checkUserApiUpdate, removeUserApi, setUserApiAllowShowUpdateAlert, setUserApiUpdateAddress } from '@/core/userApi'
import UpdateUrlDialog, { type UpdateUrlDialogType } from './UpdateUrlDialog'
import { Icon } from '@/components/common/Icon'
import settingState from '@/store/setting/state'
import apiSourceInfo from '@/utils/musicSdk/api-source-info'
import { setApiSource } from '@/core/apiSource'
import { useParallaxColors } from '@/theme/parallaxColors'
import Switch from '@/components/common/CheckBox/Switch'

const formatVersionName = (version: string) => {
  return /^\d/.test(version) ? `v${version}` : version
}

const ListItem = ({ item, activeId, checking, onRemove, onChangeAllowShowUpdateAlert, onCheckUpdate, onEditUrl }: {
  item: LX.UserApi.UserApiInfo
  activeId: string
  checking: boolean
  onRemove: (id: string, name: string) => void
  onChangeAllowShowUpdateAlert: (id: string, enabled: boolean) => void
  onCheckUpdate: (item: LX.UserApi.UserApiInfo) => void
  onEditUrl: (item: LX.UserApi.UserApiInfo) => void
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

      {/* 自动更新：填一个拉取地址，之后启动自动检查；也能立刻手动查一次 */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: c.fill2, borderColor: c.glassBorderSoft, opacity: checking ? 0.65 : 1 }]}
          activeOpacity={0.7}
          disabled={checking}
          onPress={() => { onCheckUpdate(item) }}
        >
          {checking
            ? <ActivityIndicator size="small" color={c.accentText} style={styles.spinner} />
            : <Icon name="available_updates" size={12} color={c.accentText} />}
          <Text size={11.5} color={c.accentText} style={styles.actionText}>{checking ? '检查中…' : '检查更新'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: c.fill2, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.7}
          onPress={() => { onEditUrl(item) }}
        >
          <Icon name="download-2" size={12} color={c.label2} />
          <Text size={11.5} color={c.label2} style={styles.actionText} numberOfLines={1}>
            {item.updateUrl ? '更新地址' : '设置更新地址'}
          </Text>
        </TouchableOpacity>
      </View>
      {item.updateUrl
        ? <Text size={10.5} color={c.label3} style={styles.urlText} numberOfLines={1}>{item.updateUrl}</Text>
        : null}
    </View>
  )
}

export default () => {
  const userApiList = useUserApiList()
  const apiSource = useSettingValue('common.apiSource')
  const c = useParallaxColors()
  const t = useI18n()
  const updateDialogRef = useRef<UpdateUrlDialogType>(null)
  const [checkingId, setCheckingId] = useState('')
  const [checkingAll, setCheckingAll] = useState(false)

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

  const handleCheckUpdate = useCallback((item: LX.UserApi.UserApiInfo) => {
    if (!item.updateUrl) {
      updateDialogRef.current?.show({
        name: item.name,
        updateUrl: '',
        onSave: (url) => {
          void setUserApiUpdateAddress(item.id, url).then(() => {
            toast(url ? '更新地址已保存，下次启动会自动检查' : '已关闭这个音源的自动更新')
          })
        },
      })
      return
    }
    setCheckingId(item.id)
    void checkUserApiUpdate(item, { notify: false }).then(result => {
      switch (result.status) {
        case 'updated':
          toast(`「${item.name}」已更新到 ${result.version ?? '新版本'}`)
          break
        case 'latest':
          toast(`「${item.name}」已是最新${result.version ? `（${result.version}）` : ''}`)
          break
        case 'no-url':
          toast('这个音源还没有设置更新地址')
          break
        default:
          toast(`检查失败：${result.message ?? '网络异常'}`, 'long')
      }
    }).finally(() => { setCheckingId('') })
  }, [])

  const handleEditUrl = useCallback((item: LX.UserApi.UserApiInfo) => {
    updateDialogRef.current?.show({
      name: item.name,
      updateUrl: item.updateUrl ?? '',
      onSave: (url) => {
        void setUserApiUpdateAddress(item.id, url).then(() => {
          toast(url ? '更新地址已保存，下次启动会自动检查' : '已关闭这个音源的自动更新')
        })
      },
    })
  }, [])

  const handleCheckAll = useCallback(() => {
    const targets = userApiList.filter(item => !!item.updateUrl)
    if (!targets.length) {
      toast('还没有音源设置更新地址')
      return
    }
    setCheckingAll(true)
    let updated = 0
    let failed = 0
    void (async() => {
      for (const item of targets) {
        const result = await checkUserApiUpdate(item, { notify: false })
        if (result.status === 'updated') updated += 1
        else if (result.status === 'failed') failed += 1
      }
    })().finally(() => {
      setCheckingAll(false)
      if (updated) toast(`已更新 ${updated} 个音源${failed ? `，${failed} 个检查失败` : ''}`)
      else if (failed) toast(`${failed} 个音源检查失败，可能是网络问题`, 'long')
      else toast('所有音源都是最新的')
    })
  }, [userApiList])

  return (
    <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps={'always'}>
      <View style={styles.toolbar}>
        <Text size={11} color={c.label3} style={styles.toolbarTip} numberOfLines={2}>
          填好更新地址后，启动时自动检查新版本
        </Text>
        <TouchableOpacity
          style={[styles.checkAllBtn, { backgroundColor: c.accentSoft, borderColor: c.accentSoft }]}
          activeOpacity={0.7}
          disabled={checkingAll}
          onPress={handleCheckAll}
        >
          {checkingAll ? <ActivityIndicator size="small" color={c.accentText} style={styles.spinner} /> : null}
          <Text size={11.5} color={c.accentText}>{checkingAll ? '检查中…' : '全部检查'}</Text>
        </TouchableOpacity>
      </View>
      <View onStartShouldSetResponder={() => true}>
        {
          userApiList.length
            ? userApiList.map((item) => {
              return (
                <ListItem
                  key={item.id}
                  item={item}
                  activeId={apiSource}
                  checking={checkingId === item.id}
                  onRemove={handleRemove}
                  onChangeAllowShowUpdateAlert={handleChangeAllowShowUpdateAlert}
                  onCheckUpdate={handleCheckUpdate}
                  onEditUrl={handleEditUrl}
                />
              )
            })
            : <Text style={styles.tipText} size={12.5} color={c.label3}>{t('user_api_empty')}</Text>
        }
      </View>
      <UpdateUrlDialog ref={updateDialogRef} />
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
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 8,
  },
  toolbarTip: {
    flex: 1,
  },
  checkAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 9,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionText: {
    fontWeight: '600',
  },
  spinner: {
    transform: [{ scale: 0.7 }],
    width: 12,
    height: 12,
  },
  urlText: {
    marginTop: 6,
  },
  tipText: {
    textAlign: 'center',
    marginTop: 28,
    marginBottom: 22,
  },
})

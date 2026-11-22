import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, TextInput, TouchableOpacity, View } from 'react-native'

import Section from '../../components/Section'
import { ActionRow, Block, Note, SoftButton } from '../../components/Controls'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import Popup, { type PopupType } from '@/components/common/Popup'
import CheckBox from '@/components/common/CheckBox'
import { connectServer, disconnectServer } from '@/plugins/sync'
import {
  addSyncHostHistory,
  getSyncHost,
  getSyncHostHistory,
  removeSyncHostHistory,
  setSyncHost,
} from '@/plugins/sync/data'
import { getWIFIIPV4Address } from '@/utils/nativeModules/utils'
import { updateSetting } from '@/core/common'
import { setSyncMessage } from '@/core/sync'
import { SYNC_CODE } from '@/plugins/sync/constants'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useStatus } from '@/store/sync/hook'
import { useI18n } from '@/lang'
import { createStyle, toast } from '@/utils/tools'

const addressRxp = /^https?:\/\/\S+/i

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const c = useParallaxColors()
  const isEnableSync = useSettingValue('sync.enable')
  const syncStatus = useStatus()

  const [host, setHost] = useState('')
  const [input, setInput] = useState('')
  const [address, setAddress] = useState('')
  const [authCode, setAuthCode] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const popupRef = useRef<PopupType>(null)
  const confirmAlertRef = useRef<ConfirmAlertType>(null)
  const isUnmountedRef = useRef(true)

  useEffect(() => {
    isUnmountedRef.current = false
    void getSyncHost().then(value => {
      if (isUnmountedRef.current) return
      setHost(value)
      setInput(value)
    })
    void getWIFIIPV4Address().then(value => {
      if (isUnmountedRef.current) return
      setAddress(value)
    })
    return () => {
      isUnmountedRef.current = true
    }
  }, [])

  useEffect(() => {
    switch (syncStatus.message) {
      case SYNC_CODE.authFailed:
        toast(t('setting_sync_code_fail'))
      // falls through
      case SYNC_CODE.missingAuthCode:
        confirmAlertRef.current?.setVisible(true)
        break
      case SYNC_CODE.msgBlockedIp:
        toast(t('setting_sync_code_blocked_ip'))
        break
      default:
        break
    }
  }, [syncStatus.message, t])

  const statusText = (() => {
    switch (syncStatus.message) {
      case SYNC_CODE.msgBlockedIp:
        return t('setting_sync_code_blocked_ip')
      case SYNC_CODE.authFailed:
        return t('setting_sync_code_fail')
      default:
        if (syncStatus.message) return syncStatus.message
        return syncStatus.status ? t('setting_sync_status_enabled') : t('sync_status_disabled')
    }
  })()

  const handleEnable = useCallback((next: boolean) => {
    if (next && !host) {
      toast('请先填写服务地址', 'long')
      return
    }
    updateSetting({ 'sync.enable': next })
    if (next) {
      void addSyncHostHistory(host)
      void connectServer(host)
    } else {
      void disconnectServer()
    }
  }, [host])

  const handleSubmitHost = useCallback(() => {
    const value = input.trim()
    if (value === host) return
    if (value && !addressRxp.test(value)) {
      toast(t('setting_sync_host_value_error_tip'), 'long')
      return
    }
    void setSyncHost(value)
    setHost(value)
    if (isEnableSync) {
      void connectServer(value)
    }
  }, [input, host, isEnableSync, t])

  const handleOpenHistory = useCallback(() => {
    void getSyncHostHistory().then(list => {
      setHistory([...list])
      popupRef.current?.setVisible(true)
    })
  }, [])

  const handleSelectHistory = useCallback((value: string) => {
    popupRef.current?.setVisible(false)
    setHost(value)
    setInput(value)
    void setSyncHost(value)
  }, [])

  const handleRemoveHistory = useCallback((index: number) => {
    void removeSyncHostHistory(index)
    setHistory(prev => prev.filter((_, i) => i !== index))
  }, [])

  const handleCloseAuthCode = useCallback(() => {
    setSyncMessage('')
    setAuthCode('')
    confirmAlertRef.current?.setVisible(false)
  }, [])

  const handleSubmitAuthCode = useCallback(() => {
    void connectServer(host, authCode)
    setAuthCode('')
    confirmAlertRef.current?.setVisible(false)
  }, [host, authCode])

  return (
    <>
      <Section title="连接状态">
        <Block style={styles.hero}>
          <View style={[styles.heroDot, { backgroundColor: isEnableSync ? '#2E9E5B' : c.label3 }]} />
          <View style={styles.heroText}>
            <Text size={16} color={c.label} style={styles.heroTitle} numberOfLines={1}>{statusText}</Text>
            <Text size={11} color={c.label2} style={styles.heroDesc}>
              {`本机地址 ${address || '未连接到局域网'}`}
            </Text>
          </View>
        </Block>
        <CheckBox check={isEnableSync} label="启用数据同步" onChange={handleEnable} />
        <Note>同步需要手机与服务端处于同一局域网，并在服务端开启同步服务。</Note>
      </Section>

      <Section title="服务地址">
        <Block>
          <View style={[styles.inputWrap, { backgroundColor: c.fill, borderColor: isEnableSync ? c.separator : c.glassBorderSoft }]}>
            <Icon name="available_updates" size={14} color={c.label3} />
            <TextInput
              style={[styles.input, { color: c.label }]}
              value={input}
              onChangeText={setInput}
              onBlur={handleSubmitHost}
              onSubmitEditing={handleSubmitHost}
              editable={!isEnableSync}
              placeholder="http://192.168.1.2:9527"
              placeholderTextColor={c.label3}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            {input && input !== host
              ? (
                  <TouchableOpacity style={[styles.saveBtn, { backgroundColor: c.accentSoft }]} activeOpacity={0.6} onPress={handleSubmitHost}>
                    <Text size={11.5} color={c.accentText} style={styles.saveText}>保存</Text>
                  </TouchableOpacity>
                )
              : null}
          </View>
          <Text size={11} color={c.label2} style={styles.inputHint}>
            {isEnableSync ? '同步已启用，断开后才能修改地址' : '填写服务端完整地址，包含 http:// 与端口'}
          </Text>
        </Block>

        <ActionRow
          label="同步历史"
          desc="最近使用过的服务端地址"
          onPress={handleOpenHistory}
        />
      </Section>

      <Section title="">
        <Block style={styles.actionBlock}>
          <SoftButton
            style={styles.actionBtn}
            tone={isEnableSync ? 'danger' : 'soft'}
            icon={isEnableSync ? 'close' : 'available_updates'}
            label={isEnableSync ? '断开同步' : '立即连接'}
            onPress={() => { handleEnable(!isEnableSync) }}
          />
        </Block>
      </Section>

      <Popup ref={popupRef} title="同步历史">
        <ScrollView style={styles.historyList}>
          {history.length
            ? history.map((item, index) => (
              <View key={`${item}-${index}`} style={[styles.historyItem, { borderBottomColor: c.separator }]}>
                <TouchableOpacity style={styles.historyName} activeOpacity={0.6} onPress={() => { handleSelectHistory(item) }}>
                  <Text size={13.5} color={c.label} numberOfLines={1}>{item}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.historyDel} onPress={() => { handleRemoveHistory(index) }}>
                  <Icon name="remove" size={13} color={c.label3} />
                </TouchableOpacity>
              </View>
            ))
            : <Text size={12} color={c.label3} style={styles.historyEmpty}>还没有使用记录</Text>}
        </ScrollView>
      </Popup>

      <ConfirmAlert
        onCancel={handleCloseAuthCode}
        onConfirm={handleSubmitAuthCode}
        ref={confirmAlertRef}
      >
        <View style={styles.authWrap}>
          <Text size={13} color={theme['c-font']} style={styles.authLabel}>服务端需要验证码，请输入 6 位验证码</Text>
          <TextInput
            style={[styles.authInput, { backgroundColor: c.fill, color: c.label, borderColor: c.separator }]}
            value={authCode}
            onChangeText={setAuthCode}
            placeholder="6 位验证码"
            placeholderTextColor={c.label3}
            keyboardType="number-pad"
            maxLength={6}
          />
        </View>
      </ConfirmAlert>
    </>
  )
})

/** 单独抽出来避免 hook 依赖循环 */
const styles = createStyle({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  heroDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginRight: 11,
  },
  heroText: {
    flex: 1,
  },
  heroTitle: {
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  heroDesc: {
    marginTop: 4,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    fontSize: 13,
    padding: 0,
  },
  saveBtn: {
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontWeight: '600',
  },
  inputHint: {
    marginTop: 8,
    lineHeight: 16,
  },
  actionBlock: {
    paddingVertical: 10,
  },
  actionBtn: {
    height: 46,
  },
  historyList: {
    flexShrink: 1,
    flexGrow: 0,
    maxHeight: 320,
    paddingHorizontal: 15,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  historyName: {
    flex: 1,
  },
  historyDel: {
    padding: 6,
  },
  historyEmpty: {
    textAlign: 'center',
    marginVertical: 20,
  },
  authWrap: {
    minWidth: 260,
  },
  authLabel: {
    marginBottom: 10,
    lineHeight: 18,
  },
  authInput: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    letterSpacing: 4,
  },
})

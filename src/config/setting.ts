import { storageDataPrefix, storageDataPrefixOld } from '@/config/constant'
import defaultSetting from '@/config/defaultSetting'
import { getData, removeData, saveData } from '@/plugins/storage'
import { migrateOldSetting, migrateSetting } from './migrateSetting'
import settingState from '@/store/setting/state'
import { migrateMetaData, migrateListData } from './migrate'
import { exitApp, tipDialog } from '@/utils/tools'
import { compareVer } from '@/utils'

// 业务相关工具方法


const primitiveType = ['string', 'boolean', 'number']
const checkPrimitiveType = (val: any): boolean => val === null || primitiveType.includes(typeof val)

/**
 * 可参与比较的值类型
 *
 * 原来只认 string/boolean/number，导致所有「数组类型」的设置项（最典型的是
 * common.apiSourceList —— 启用的音源列表）在 updateSetting 里被直接 continue 跳过：
 * 界面上的开关点了没反应、默认音源切不了，全都源于这一行。
 * 这里把数组也纳入比较，并用浅比较判断是否真的变了。
 */
const checkComparableType = (val: any): boolean => checkPrimitiveType(val) || Array.isArray(val)
const isSameValue = (a: any, b: any): boolean => {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => item === b[index])
  }
  return false
}

const mergeSetting = (originSetting: LX.AppSetting, targetSetting?: Partial<LX.AppSetting> | null): {
  setting: LX.AppSetting
  updatedSettingKeys: Array<keyof LX.AppSetting>
  updatedSetting: Partial<LX.AppSetting>
} => {
  let originSettingCopy: LX.AppSetting = { ...originSetting }
  // const defaultVersion = targetSettingCopy.version
  const updatedSettingKeys: Array<keyof LX.AppSetting> = []
  const updatedSetting: Partial<LX.AppSetting> = {}

  if (targetSetting) {
    const originSettingKeys = Object.keys(originSettingCopy)
    const targetSettingKeys = Object.keys(targetSetting)

    if (originSettingKeys.length > targetSettingKeys.length) {
      for (const key of targetSettingKeys as Array<keyof LX.AppSetting>) {
        const targetValue: any = targetSetting[key]
        // if (checkPrimitiveType(value)) {
        if (!checkComparableType(targetValue) || isSameValue(targetValue, originSettingCopy[key]) || originSettingCopy[key] === undefined) continue
        updatedSettingKeys.push(key)
        updatedSetting[key] = targetValue
        // @ts-expect-error
        originSettingCopy[key] = targetValue
        // } else {
        //   if (!isPrimitive && currentValue != undefined) handleMergeSetting(value, currentValue)
        // }
      }
    } else {
      for (const key of originSettingKeys as Array<keyof LX.AppSetting>) {
        const targetValue: any = targetSetting[key]
        // if (checkPrimitiveType(value)) {
        if (!checkComparableType(targetValue) || isSameValue(targetValue, originSettingCopy[key])) continue
        updatedSettingKeys.push(key)
        updatedSetting[key] = targetValue
        // @ts-expect-error
        originSettingCopy[key] = targetValue
        // } else {
        //   if (!isPrimitive && currentValue != undefined) handleMergeSetting(value, currentValue)
        // }
      }
    }
  }

  return {
    setting: originSettingCopy,
    updatedSettingKeys,
    updatedSetting,
  }
}
export const updateSetting = (setting?: Partial<LX.AppSetting> | null, isInit: boolean = false) => {
  let originSetting: LX.AppSetting
  if (isInit) {
    originSetting = { ...defaultSetting }
  } else originSetting = settingState.setting

  const result = mergeSetting(originSetting, setting)

  result.setting.version = defaultSetting.version

  return result
}

export const initSetting = async() => {
  let setting: Partial<LX.AppSetting> | null = await getData(storageDataPrefix.setting)


  // 已有配置：每次启动都按版本号跑一次「逐级迁移」，靠版本闸门保证只生效一次
  // 只有从 v1 之前的旧存储升级时，才走 migrateOldSetting 那套字段搬家
  if (setting) {
    setting = migrateSetting(setting)
  } else {
    const config = await getData<{ setting?: any }>(storageDataPrefixOld.setting)
    if (config != null) {
      setting = migrateOldSetting(config)
      try {
        await migrateListData()
        await migrateMetaData()
      } catch (err: any) {
        void tipDialog({
          title: '数据迁移失败 (Failed to migrate data)',
          message: `请截图并在 GitHub 反馈。为了防止数据丢失，应用将停止运行。错误信息：\n${(err.stack ?? err.message) as string}`,
          btnText: 'Exit',
          bgClose: false,
        }).then(() => {
          exitApp()
        })
        throw err
      }
      await removeData(storageDataPrefixOld.setting)
    }
  }

  // console.log(setting)
  const updatedSetting = updateSetting(setting, true)

  // 2.3 起恢复「首页左右滑动切页」：只在现在就听/排行榜/资料库之间生效，
  // 搜索页与设置页（含二级页、日志页）自动禁用，避免误滑。
  const storedVersion = typeof setting?.version === 'string' ? setting.version : null
  if (storedVersion && compareVer(storedVersion, '2.3') < 0) {
    updatedSetting.setting['common.homePageScroll'] = true
    if (!updatedSetting.updatedSettingKeys.includes('common.homePageScroll')) {
      updatedSetting.updatedSettingKeys.push('common.homePageScroll')
      updatedSetting.updatedSetting['common.homePageScroll'] = true
    }
  }

  void saveData(storageDataPrefix.setting, updatedSetting.setting)

  return updatedSetting
}

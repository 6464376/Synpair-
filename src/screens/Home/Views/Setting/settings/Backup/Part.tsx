import { memo, useRef } from 'react'
import { View } from 'react-native'

import { useI18n } from '@/lang'
import { Block, Note, SoftButton } from '../../components/Controls'
import { createStyle } from '@/utils/tools'
import ListImportExport, { type ListImportExportType } from './ListImportExport'

/**
 * 歌单备份（导入 / 导出）
 * 用统一 SoftButton 风格，替代旧 SubTitle + Button 的小按钮。
 */
export default memo(() => {
  const t = useI18n()
  const listImportExportRef = useRef<ListImportExportType>(null)

  return (
    <>
      <Block>
        <View style={styles.row}>
          <SoftButton
            label={t('setting_backup_part_import_list')}
            icon="add_folder"
            onPress={() => listImportExportRef.current?.import()}
            style={styles.btn}
          />
          <SoftButton
            label={t('setting_backup_part_export_list')}
            icon="share"
            tone="ghost"
            onPress={() => listImportExportRef.current?.export()}
            style={styles.btn}
          />
        </View>
        <Note>导出为与桌面版通用的列表备份文件；导入会按歌单 ID 合并到本机。</Note>
      </Block>
      <ListImportExport ref={listImportExportRef} />
    </>
  )
})

const styles = createStyle({
  row: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 4,
  },
  btn: {
    flex: 1,
  },
})

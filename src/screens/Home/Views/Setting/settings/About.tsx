import { memo } from 'react'
import { Image, Linking, TouchableOpacity, View } from 'react-native'

import Section from '../components/Section'
import { createStyle, clipboardWriteText, toast } from '@/utils/tools'
import { useParallaxColors } from '@/theme/parallaxColors'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { showPactModal } from '@/core/common'

const currentVer = process.versions.app
const buildCode = process.versions.buildNumber
const CONTACT_EMAIL = '1974522740@qq.com'

/**
 * 关于页
 * 统一了图标体系：所有条目都是「40×40 圆角色块 + 21 号图标 + 标题/说明」，
 * 不再出现有的用字体图标、有的用字母徽标、大小还不一致的情况。
 */
const InfoRow = memo(({ icon, title, desc, value, onPress, onLongPress }: {
  icon: string
  title: string
  desc?: string
  value?: string
  onPress?: () => void
  onLongPress?: () => void
}) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      style={styles.row}
      activeOpacity={onPress || onLongPress ? 0.65 : 1}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
    >
      <View style={[styles.iconTile, { backgroundColor: c.accentSoft }]}>
        <Icon name={icon} size={21} color={c.accentText} />
      </View>
      <View style={styles.rowText}>
        <Text size={14} color={c.label} style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        {desc ? <Text size={11} color={c.label3} style={styles.rowDesc} numberOfLines={2}>{desc}</Text> : null}
        {value ? <Text size={12.5} color={c.accentText} style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}
      </View>
      {onPress ? <Icon name="chevron-right" size={15} color={c.chevron} /> : null}
    </TouchableOpacity>
  )
})

export default memo(() => {
  const c = useParallaxColors()

  const openPactModal = () => { showPactModal() }

  const openMail = () => {
    Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch(() => {
      clipboardWriteText(CONTACT_EMAIL)
      toast('没有找到邮件应用，邮箱已复制')
    })
  }

  const copyMail = () => {
    clipboardWriteText(CONTACT_EMAIL)
    toast('邮箱已复制')
  }

  return (
    <>
    <Section title="">
      {/* 品牌头：大图标 + 应用名 + 版本胶囊 */}
      <View style={styles.hero}>
        <Image source={require('@/resources/images/app_icon.png')} style={styles.heroIcon} resizeMode="contain" />
        <View style={styles.heroText}>
          <Text size={22} color={c.label} style={styles.heroName}>Synpair</Text>
          <Text size={11.5} color={c.label3} style={styles.heroSlogan}>一个安静、克制的本地音乐播放器</Text>
          {currentVer
            ? (
                <View style={[styles.verChip, { backgroundColor: c.accentSoft }]}>
                  <Text size={10.5} color={c.accentText} style={styles.verText}>
                    {`v${currentVer}${buildCode ? ` · ${buildCode}` : ''}`}
                  </Text>
                </View>
              )
            : null}
        </View>
      </View>

      <InfoRow
        icon="logo"
        title="基于 LX Music Mobile"
        desc="遵循 GPL-3.0 开源协议，播放内核、音源解析等能力来自该开源项目及社区。"
      />
      <InfoRow
        icon="sd-card"
        title="数据只留在本机"
        desc="不会收集个人信息，听歌记录与设置都保存在手机里，没有广告、弹窗和升级催促。"
      />
      <InfoRow
        icon="share"
        title="联系邮箱"
        desc="点按写邮件，长按复制地址"
        value={CONTACT_EMAIL}
        onPress={openMail}
        onLongPress={copyMail}
      />
      <InfoRow
        icon="help"
        title="许可协议"
        desc="查看应用内用户协议与词语约定"
        onPress={openPactModal}
      />
    </Section>
    </>
  )
})

const styles = createStyle({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    gap: 14,
  },
  heroIcon: {
    width: 62,
    height: 62,
    borderRadius: 18,
  },
  heroText: {
    flex: 1,
  },
  heroName: {
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroSlogan: {
    marginTop: 4,
    lineHeight: 16,
  },
  verChip: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 9,
  },
  verText: {
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '700',
  },
  rowDesc: {
    marginTop: 3,
    lineHeight: 16,
  },
  rowValue: {
    marginTop: 4,
    fontWeight: '600',
  },
})

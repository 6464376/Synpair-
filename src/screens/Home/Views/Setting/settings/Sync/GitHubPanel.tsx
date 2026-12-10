import { memo, useCallback, useEffect, useMemo, useState, useRef } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { showAppDialog } from '@/core/appDialog'
import { createStyle, toast } from '@/utils/tools'
import Modal, { type ModalType } from '@/components/common/Modal'
import { GlassPanel } from '@/components/common/GlassBlur'
import { getUserLists, getListMusics } from '@/utils/listManage'
import { Block, Note, SoftButton } from '../../components/Controls'
import FoldSection from '../../components/FoldSection'
import {
  checkPlaylists,
  clearGitHubConfig,
  isBound,
  loadGitHubConfig,
  runSync,
  saveGitHubConfig,
  type GitHubSyncConfig,
  type SyncChoice,
} from '@/core/playlistSync'
import { GitHubPlaylistSync } from '@/core/playlistSync/github'
import { DATA_FILE } from '@/core/playlistSync/dataBundle'
import { subscribeSyncNow } from '@/core/settingPanel'
import SyncContentDialog, { type SyncSelection } from './SyncContentDialog'

/**
 * GitHub 歌单同步面板（替换原来的自建服务器账号体系）
 *
 * 布局刻意把「歌单列表」和「搜索」做在同一张卡里：
 * 搜索框固定在这张卡的顶部，下面直接就是勾选列表，
 * 输关键字即时过滤，不用再跳一个独立的搜索页。
 */

interface ListRow {
  id: string
  name: string
  count: number
}

const pad = (n: number) => String(n).padStart(2, '0')
const formatTime = (ts: number) => {
  if (!ts) return '还没同步过'
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default memo(() => {
  const c = useParallaxColors()
  const autoCheck = useSettingValue('sync.githubAutoCheck')
  const includeData = useSettingValue('sync.githubIncludeData')
  const scope = useSettingValue('sync.githubPlaylistIds')

  const [config, setConfig] = useState<GitHubSyncConfig | null>(null)
  const [token, setToken] = useState('')
  const [owner, setOwner] = useState('')
  const [repo, setRepo] = useState('')
  const [path, setPath] = useState('playlists.json')
  const [busy, setBusy] = useState('')
  const [lists, setLists] = useState<ListRow[]>([])
  const [keyword, setKeyword] = useState('')
  // 「立即同步」先弹内容选择，而不是直接开跑
  const [contentOpen, setContentOpen] = useState(false)
  // 使用说明弹窗
  const helpRef = useRef<ModalType>(null)

  const bound = !!config && isBound(config)
  const selected = useMemo(() => (Array.isArray(scope) ? scope : []), [scope])

  useEffect(() => {
    void loadGitHubConfig().then(value => {
      setConfig(value)
      setOwner(value.owner)
      setRepo(value.repo)
      setPath(value.path)
    })
    void getUserLists().then(async userLists => {
      const rows = await Promise.all(userLists.map(async list => ({
        id: list.id,
        name: list.name,
        count: (await getListMusics(list.id)).length,
      })))
      setLists(rows)
    })
  }, [])

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    return q ? lists.filter(l => l.name.toLowerCase().includes(q)) : lists
  }, [lists, keyword])

  const isChecked = useCallback((id: string) => selected.length === 0 || selected.includes(id), [selected])

  const toggleList = useCallback((id: string) => {
    const allIds = lists.map(l => l.id)
    let next: string[]
    if (selected.length === 0) {
      // 当前是「全部」，取消某个 → 落成显式白名单
      next = allIds.filter(item => item !== id)
    } else {
      const set = new Set(selected)
      if (set.has(id)) set.delete(id)
      else set.add(id)
      next = allIds.filter(item => set.has(item))
    }
    if (!next.length) {
      toast('至少保留一个歌单；想全选请点右上角「全选」', 'long')
      return
    }
    updateSetting({ 'sync.githubPlaylistIds': next.length === allIds.length ? [] : next })
  }, [lists, selected])

  const selectAll = useCallback(() => {
    updateSetting({ 'sync.githubPlaylistIds': [] })
  }, [])

  const handleBind = useCallback(async() => {
    if (busy) return
    // 已绑定后令牌留空表示「沿用已保存的那一个」，方便只改仓库或路径
    let tokenValue = token.trim()
    if (!tokenValue) tokenValue = config?.token ?? ''
    const target = {
      token: tokenValue,
      owner: owner.trim(),
      repo: repo.trim(),
      path: path.trim() || 'playlists.json',
    }
    if (!tokenValue || !target.owner || !target.repo) {
      toast(tokenValue ? '用户名和仓库名都要填' : '令牌、用户名、仓库名都要填', 'long')
      return
    }
    setBusy('bind')
    try {
      const client = new GitHubPlaylistSync(target)
      const info = await client.testAccess()
      const next = await saveGitHubConfig({ ...target, lastHash: '' })
      setConfig(next)
      setToken('')
      toast(`已绑定 ${info.name}${info.private ? '（私有仓库）' : ''}`)
    } catch (err: any) {
      toast(`绑定失败：${err?.message ?? '请检查令牌与仓库名'}`, 'long')
    } finally {
      setBusy('')
    }
  }, [busy, token, owner, repo, path, config?.token])

  const handleUnbind = useCallback(() => {
    void showAppDialog({
      title: '解除 GitHub 绑定',
      message: '只会清除本机保存的令牌和同步记录，不会删除仓库里的歌单文件，也不会动本机歌单。',
      actions: [
        { key: 'cancel', text: '取消', kind: 'neutral' },
        { key: 'ok', text: '解除绑定', kind: 'confirm', danger: true },
      ],
    }).then(async key => {
      if (key !== 'ok') return
      await clearGitHubConfig()
      setConfig(await loadGitHubConfig())
      toast('已解除绑定')
    })
  }, [])

  const runChoice = useCallback(async(choice: SyncChoice) => {
    if (busy) return
    setBusy('sync')
    try {
      const result = await runSync(choice)
      if (result) {
        setConfig(await loadGitHubConfig())
        toast(`同步完成：${result.summary.playlists} 个歌单 · ${result.summary.tracks} 首`)
      }
    } catch (err: any) {
      toast(`同步失败：${err?.message ?? '请稍后重试'}`, 'long')
    } finally {
      setBusy('')
    }
  }, [busy])

  const handleSyncNow = useCallback(() => {
    setContentOpen(true)
  }, [])

  // 资料库的「歌单同步」直接触发这里的「立即同步」弹窗
  useEffect(() => subscribeSyncNow(() => { setContentOpen(true) }), [])

  /** 弹窗里选好「同步哪些歌单 + 要不要带其他数据 + 方向」后才真正执行 */
  const handleSyncConfirm = useCallback((selection: SyncSelection) => {
    setContentOpen(false)
    updateSetting({ 'sync.githubPlaylistIds': selection.ids })
    updateSetting({ 'sync.githubIncludeData': selection.includeData })
    void runChoice(selection.choice)
  }, [runChoice])

  const handleCheck = useCallback(async() => {
    if (busy) return
    setBusy('check')
    try {
      await checkPlaylists({ manual: true })
      setConfig(await loadGitHubConfig())
    } finally {
      setBusy('')
    }
  }, [busy])

  const syncing = busy === 'sync' || busy === 'check'

  return (
    <>
      {/* 账号卡：已绑定显示仓库，未绑定直接展开表单 */}
      <View style={[styles.accountCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <View style={[styles.accountIcon, { backgroundColor: bound ? c.accentSoft : c.fill }]}>
          <Icon name={bound ? 'checkbox-marked' : 'logo'} size={18} color={bound ? c.accentText : c.label2} />
        </View>
        <View style={styles.accountInfo}>
          <Text size={14.5} color={c.label} style={styles.accountTitle} numberOfLines={1}>
            {bound ? `${config.owner}/${config.repo}` : 'GitHub 同步'}
          </Text>
          <Text size={11} color={c.label2} numberOfLines={1}>
            {bound
              ? `上次同步 ${formatTime(config.lastSyncAt)}`
              : '把歌单存进自己的 GitHub 仓库，多设备共用一份'}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.helpBtn, { backgroundColor: c.fill }]}
          activeOpacity={0.6}
          onPress={() => { helpRef.current?.setVisible(true) }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="GitHub 同步使用说明"
        >
          <Icon name="info" size={15} color={c.label2} />
        </TouchableOpacity>
        {busy === 'bind' ? <ActivityIndicator size="small" color={c.accentText} /> : null}
      </View>

      {bound
        ? (
            <View style={styles.actionRow}>
              <SoftButton label="立即同步" icon="available_updates" onPress={handleSyncNow} disabled={syncing} style={styles.actionBtn} />
              <SoftButton label={busy === 'check' ? '检查中…' : '检查云端'} icon="search-2" tone="ghost" onPress={handleCheck} disabled={syncing} style={styles.actionBtn} />
            </View>
          )
        : null}

      <FoldSection
        title={bound ? '仓库设置' : '绑定 GitHub 仓库'}
        desc={bound ? `${config.owner}/${config.repo}/${config.path}` : '填一个只给该仓库读写权限的令牌'}
        icon="logo"
      >
        <Field label="访问令牌 Token">
          <TextInput
            style={[styles.input, { color: c.label, backgroundColor: c.fill }]}
            value={token}
            onChangeText={setToken}
            placeholder={bound ? '已保存，留空表示不改' : 'ghp_… 或 github_pat_…'}
            placeholderTextColor={c.label3}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
          />
        </Field>
        <View style={styles.twoCol}>
          <Field label="用户名 / 组织" style={styles.col}>
            <TextInput
              style={[styles.input, { color: c.label, backgroundColor: c.fill }]}
              value={owner}
              onChangeText={setOwner}
              placeholder="GitHub 用户名"
              placeholderTextColor={c.label3}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </Field>
          <Field label="仓库名" style={styles.col}>
            <TextInput
              style={[styles.input, { color: c.label, backgroundColor: c.fill }]}
              value={repo}
              onChangeText={setRepo}
              placeholder="synpair-playlists"
              placeholderTextColor={c.label3}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </Field>
        </View>
        <Field label="文件路径">
          <TextInput
            style={[styles.input, { color: c.label, backgroundColor: c.fill }]}
            value={path}
            onChangeText={setPath}
            placeholder="playlists.json"
            placeholderTextColor={c.label3}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Field>
        <Text size={10.5} color={c.label3} style={styles.hint}>
          建议在 GitHub → Settings → Developer settings 新建 Fine-grained token，只勾选这个仓库的
          「Contents: Read and write」。令牌只保存在本机，不会上传到任何第三方服务器。
        </Text>
        <View style={styles.bindRow}>
          <SoftButton
            label={busy === 'bind' ? '验证中…' : (bound ? '保存并验证' : '验证并绑定')}
            icon="checkbox-marked"
            onPress={handleBind}
            disabled={!!busy}
            style={styles.bindBtn}
          />
          {bound
            ? <SoftButton label="解除绑定" tone="danger" onPress={handleUnbind} disabled={!!busy} style={styles.unbindBtn} />
            : null}
        </View>
      </FoldSection>

      {/* 列表 + 搜索放在同一张卡：搜索在顶部，下面是过滤后的歌单 */}
      <View style={[styles.listCard, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <View style={styles.listHead}>
          <View style={styles.listTitleRow}>
            <Text size={13.5} color={c.label} style={styles.listTitle}>同步的歌单</Text>
            <TouchableOpacity onPress={selectAll} activeOpacity={0.6} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text size={11.5} color={c.accentText} style={styles.selectAll}>全选</Text>
            </TouchableOpacity>
          </View>
          <View style={[styles.searchBox, { backgroundColor: c.fill }]}>
            <Icon name="search-2" size={13} color={c.label3} />
            <TextInput
              style={[styles.searchInput, { color: c.label }]}
              value={keyword}
              onChangeText={setKeyword}
              placeholder="搜索歌单名"
              placeholderTextColor={c.label3}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {keyword
              ? (
                  <TouchableOpacity onPress={() => { setKeyword('') }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Icon name="close" size={12} color={c.label3} />
                  </TouchableOpacity>
                )
              : null}
          </View>
          <Text size={10} color={c.label3} style={styles.listNote}>
            {selected.length === 0
              ? `全部 ${lists.length} 个歌单都会同步`
              : `已选 ${filtered.filter(l => isChecked(l.id)).length} / ${lists.length} 个（显示的是筛选结果）`}
          </Text>
        </View>

        <ScrollView style={styles.listBody} nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {filtered.length
            ? filtered.map(row => {
              const checked = isChecked(row.id)
              return (
                  <TouchableOpacity
                    key={row.id}
                    style={[styles.listRow, { borderTopColor: c.separator }]}
                    activeOpacity={0.6}
                    onPress={() => { toggleList(row.id) }}
                  >
                    <View style={[
                      styles.check,
                      {
                        borderColor: checked ? c.accent : c.separator,
                        backgroundColor: checked ? c.accent : 'transparent',
                      },
                    ]}>
                      {checked ? <Icon name="checkbox-marked" size={10} color="#fff" /> : null}
                    </View>
                    <Text size={13} color={c.label} style={styles.rowName} numberOfLines={1}>{row.name}</Text>
                    <Text size={10.5} color={c.label3}>{row.count} 首</Text>
                  </TouchableOpacity>
              )
            })
            : (
                <View style={styles.empty}>
                  <Text size={11.5} color={c.label3}>
                    {lists.length ? '没有匹配的歌单' : '还没有自建歌单'}
                  </Text>
                </View>
              )}
        </ScrollView>
      </View>

      <Block>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text size={13.5} color={c.label}>每天自动检查</Text>
            <Note>每天最多查一次；云端有改动时才会提示，不会自动覆盖本机。</Note>
          </View>
          <TouchableOpacity
            style={[styles.switch, { backgroundColor: autoCheck ? c.accent : c.fill }]}
            activeOpacity={0.8}
            onPress={() => { updateSetting({ 'sync.githubAutoCheck': !autoCheck }) }}
            accessibilityRole="switch"
            accessibilityState={{ checked: autoCheck }}
          >
            <View style={[styles.knob, { backgroundColor: '#fff', alignSelf: autoCheck ? 'flex-end' : 'flex-start' }]} />
          </TouchableOpacity>
        </View>
        {config?.lastCheck
          ? <Note>{`上次检查：${formatTime(config.lastCheck)}`}</Note>
          : null}
        <View style={[styles.switchRow, styles.switchRowSpacing]}>
          <View style={styles.switchText}>
            <Text size={13.5} color={c.label}>同时同步收藏与播放数据</Text>
            <Note>收藏、不喜欢、最近播放、听歌统计和大部分设置项，存到同目录的 {DATA_FILE}。合并时按歌曲去重，不会互相覆盖。</Note>
          </View>
          <TouchableOpacity
            style={[styles.switch, { backgroundColor: includeData ? c.accent : c.fill }]}
            activeOpacity={0.8}
            onPress={() => { updateSetting({ 'sync.githubIncludeData': !includeData }) }}
            accessibilityRole="switch"
            accessibilityState={{ checked: includeData }}
          >
            <View style={[styles.knob, { backgroundColor: '#fff', alignSelf: includeData ? 'flex-end' : 'flex-start' }]} />
          </TouchableOpacity>
        </View>
        <Note>
          歌单写 {config?.path ?? 'playlists.json'}；试听列表和本地文件歌曲不会上传。同步文件都是普通 JSON，可以自己查看或备份。
        </Note>
      </Block>

      {/* 使用说明：介绍每个小按键的作用与使用方法 */}
      <Modal ref={helpRef} bgColor="rgba(18, 14, 28, 0.22)">
        <View style={styles.helpHost} pointerEvents="box-none">
          <View style={[styles.helpCard, { backgroundColor: c.glassStrong, borderColor: c.glassBorderSoft, shadowColor: c.glassShadow }]}>
            <GlassPanel />
            <View style={styles.helpHead}>
              <View style={[styles.helpIcon, { backgroundColor: c.accentSoft }]}>
                <Icon name="info" size={16} color={c.accentText} />
              </View>
              <Text size={16} color={c.label} style={styles.helpTitle}>GitHub 同步使用说明</Text>
            </View>
            <ScrollView style={styles.helpScroll} showsVerticalScrollIndicator={false}>
              <Text size={12.5} color={c.label2} style={styles.helpBody}>
                一、怎么绑定：{'\n'}
                在 GitHub → Settings → Developer settings 新建一个 Fine-grained token，
                只勾选目标仓库的「Contents: Read and write」，然后把令牌、用户名、仓库名、
                文件路径填好，点「验证并绑定」。令牌只保存在本机。
                {'\n\n'}
                二、各按键的作用：{'\n'}
                · 立即同步：先勾选要同步的歌单和内容，确认后上传 / 拉取到仓库；{'\n'}
                · 检查云端：手动看一次仓库里有没有新改动，有差异会提示，不会自动覆盖；{'\n'}
                · 全选：一键选中全部歌单（不选默认就是全部）；{'\n'}
                · 每天自动检查：每天最多查一次，云端有改动才提示；{'\n'}
                · 同时同步收藏与播放数据：把收藏、不喜欢、最近播放、听歌统计和大部分设置一并同步。
                {'\n\n'}
                三、使用方法：{'\n'}
                先在 A 设备绑定并「立即同步」上传，再到 B 设备绑定同一个仓库后「立即同步」拉取，
                两边歌单就一致了。同步文件是普通 JSON，可随时在仓库里查看或备份。
              </Text>
            </ScrollView>
            <TouchableOpacity
              style={[styles.helpOk, { backgroundColor: c.accentSoft }]}
              activeOpacity={0.65}
              onPress={() => { helpRef.current?.setVisible(false) }}
            >
              <Text size={13} color={c.accentText} style={styles.helpOkText}>知道了</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <SyncContentDialog
        visible={contentOpen}
        lists={lists}
        selected={selected}
        includeData={!!includeData}
        onClose={() => { setContentOpen(false) }}
        onConfirm={handleSyncConfirm}
      />
    </>
  )
})

const Field = ({ label, children, style }: { label: string, children: React.ReactNode, style?: any }) => {
  const c = useParallaxColors()
  return (
    <View style={[styles.field, style]}>
      <Text size={11} color={c.label3} style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  )
}

const styles = createStyle({
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  accountIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  accountInfo: {
    flex: 1,
  },
  helpBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
  accountTitle: {
    fontWeight: '700',
    marginBottom: 3,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  actionBtn: {
    flex: 1,
  },
  field: {
    marginBottom: 10,
  },
  fieldLabel: {
    marginBottom: 5,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  input: {
    height: 38,
    borderRadius: 10,
    paddingHorizontal: 11,
    fontSize: 12.5,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 8,
  },
  col: {
    flex: 1,
  },
  hint: {
    lineHeight: 16,
    paddingTop: 2,
    paddingBottom: 6,
  },
  bindRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bindBtn: {
    flex: 1.4,
  },
  unbindBtn: {
    flex: 1,
  },
  listCard: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listHead: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 8,
  },
  listTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  listTitle: {
    fontWeight: '700',
  },
  selectAll: {
    fontWeight: '600',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 36,
    borderRadius: 11,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    height: 36,
    fontSize: 12.5,
    padding: 0,
  },
  listNote: {
    marginTop: 7,
  },
  listBody: {
    maxHeight: 246,
    borderTopWidth: 0,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderTopWidth: 0.5,
  },
  check: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowName: {
    flex: 1,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 6,
  },
  switchRowSpacing: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(128,128,128,0.2)',
  },
  switchText: {
    flex: 1,
  },
  switch: {
    width: 44,
    height: 26,
    borderRadius: 13,
    padding: 3,
    justifyContent: 'center',
  },
  knob: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  helpHost: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
  helpCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 26,
  },
  helpHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  helpIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpTitle: {
    flex: 1,
    fontWeight: '800',
  },
  helpScroll: {
    maxHeight: 360,
  },
  helpBody: {
    lineHeight: 20,
  },
  helpOk: {
    marginTop: 18,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpOkText: {
    fontWeight: '700',
  },
})

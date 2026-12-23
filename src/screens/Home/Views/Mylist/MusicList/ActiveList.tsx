import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useActiveListId, useListFetching } from '@/store/list/hook'
import listState from '@/store/list/state'
import { createStyle } from '@/utils/tools'
import { getListPrevSelectId } from '@/utils/data'
import { setActiveList } from '@/core/list'
import Text from '@/components/common/Text'
import { LIST_IDS } from '@/config/constant'
import Loading from '@/components/common/Loading'
import { useSettingValue } from '@/store/setting/hook'

export interface ActiveListProps {
  onBack?: () => void
  onShowSearchBar: () => void
  onScrollToTop: () => void
  onLocatePlaying: () => void
}
export interface ActiveListType {
  setVisibleBar: (visible: boolean) => void
}

export default forwardRef<ActiveListType, ActiveListProps>(({ onBack, onShowSearchBar, onScrollToTop, onLocatePlaying }, ref) => {
  const c = useParallaxColors()
  const currentListId = useActiveListId()
  const fetching = useListFetching(currentListId)
  const langId = useSettingValue('common.langId')
  const currentListName = useMemo(() => {
    switch (currentListId) {
      case LIST_IDS.TEMP:
        return global.i18n.t('list_name_temp')
      case LIST_IDS.DEFAULT:
        return global.i18n.t('list_name_default')
      case LIST_IDS.LOVE:
        return global.i18n.t('list_name_love')
      default:
        return listState.allList.find(l => l.id === currentListId)?.name ?? ''
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentListId, langId])
  const [visibleBar, setVisibleBar] = useState(true)

  useImperativeHandle(ref, () => ({
    setVisibleBar(visible) {
      setVisibleBar(visible)
    },
  }))

  const showList = () => {
    if (onBack) onBack()
    else global.app_event.changeLoveListVisible(true)
  }

  useEffect(() => {
    // 从「资料库首页」点进某个歌单时（onBack 存在），activeListId 已经由点击同步设置好了，
    // 这里绝对不能再从存储里读「上次选中的歌单」去覆盖它：
    // saveListPrevSelectId 是异步写，读回来的往往还是上一个歌单的 id，
    // 覆盖后会触发 mylistToggled，列表先渲染成上一个歌单再切回来 —— 就是那一下「闪」。
    if (onBack) return
    void getListPrevSelectId().then((id) => {
      setActiveList(id)
    })
  }, [onBack])

  return (
    <View style={[styles.wrap, { opacity: visibleBar ? 1 : 0 }]}>
      <TouchableOpacity
        onPress={showList}
        onLongPress={onScrollToTop}
        activeOpacity={0.65}
        style={[styles.listPill, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
      >
        <Icon name={onBack ? 'back-2' : 'album'} size={13} color={c.accentText} />
        {fetching ? <Loading color={c.label3} style={styles.loading} /> : null}
        <Text style={styles.listName} numberOfLines={1} size={13.5} color={c.label}>{currentListName}</Text>
        {onBack ? null : <Icon name="chevron-right" size={11} color={c.chevron} />}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.roundBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
        onPress={onLocatePlaying}
        activeOpacity={0.6}
        accessibilityLabel="定位正在播放的歌曲"
      >
        <Icon name="play-outline" size={15} color={c.accentText} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.roundBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
        onPress={onShowSearchBar}
        activeOpacity={0.6}
        accessibilityLabel="搜索歌单内歌曲"
      >
        <Icon name="search-2" size={15} color={c.label2} />
      </TouchableOpacity>
    </View>
  )
})


const styles = createStyle({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 15,
    paddingTop: 2,
    paddingBottom: 8,
  },
  listPill: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    gap: 7,
  },
  listName: {
    flex: 1,
    fontWeight: '700',
  },
  loading: {
    marginRight: 2,
  },
  roundBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

export const createEmptyState = (): LX.PlayStat.PlayStatState => ({
  totalPlays: 0,
  totalSeconds: 0,
  songs: [],
  artists: [],
  days: {},
  hours: new Array(24).fill(0),
  cities: {},
  since: Date.now(),
  version: 0,
})

export const state: LX.PlayStat.PlayStatState = createEmptyState()

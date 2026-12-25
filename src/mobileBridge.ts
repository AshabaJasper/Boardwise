import { search, cancel } from './mobileEngine'
import { mobileStore, mobileRecovery } from './mobileStore'

const desktopOnly = async (): Promise<never> => {
  throw Error('Local folder sharing is available in the desktop app.')
}
window.bw = {
  ...mobileStore,
  search,
  cancel,
  info: async () => ({
    data: 'This device',
    battery: true,
    recovered: await mobileRecovery(),
    coach: '',
  }),
  latest: async () => null,
  saveSnapshot: desktopOnly,
  deleteSnapshot: desktopOnly,
  openCoach: desktopOnly,
  chooseCoach: desktopOnly,
  reply: desktopOnly,
}

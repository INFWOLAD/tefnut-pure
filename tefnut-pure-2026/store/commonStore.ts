import { create } from 'zustand'

type Session = {
  username: string
  url: string
  serverMajor: number
}

type CommonState = {
  session?: Session
  accountBusy: boolean
  accountRevision: number
  beginAccountUpdate: () => boolean
  finishAccountUpdate: () => void
  refreshAccount: () => void
  browserUrl: string
  setSession: (session?: Session) => void
  setBrowserUrl: (url: string) => void
}

export const commonStore = create<CommonState>((set, get) => ({
  setSession: (session) => set({ session }),
  accountBusy: false,
  accountRevision: 0,
  beginAccountUpdate: () => {
    if (get().accountBusy) return false
    set({ accountBusy: true })
    return true
  },
  finishAccountUpdate: () => set({ accountBusy: false }),
  refreshAccount: () => set((state) => ({ accountRevision: state.accountRevision + 1 })),
  browserUrl: '',
  setBrowserUrl: (url) => set({ browserUrl: url }),
}))

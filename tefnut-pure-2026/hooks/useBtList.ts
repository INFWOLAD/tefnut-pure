import { getHttpStatus, request } from '@/utils/request'
import { commonStore } from '@/store/commonStore'
import { useIsFocused } from '@react-navigation/native'
import { useCallback, useEffect, useReducer, useState, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

type Torrent = {
  name: string
  state: string
  added_on: number
  num_seeds: number
  dlspeed: number
  upspeed: number
  eta: number
  time_active: number
  size: number
  progress: number
}

type ServerState = {
  connection_status?: string
  dl_info_speed?: number
  up_info_speed?: number
}

type MainData = {
  rid: number
  full_update: boolean
  torrents?: Record<string, Torrent>
  server_state?: ServerState
}

function subscribeToAppState(callback: () => void) {
  const subscription = AppState.addEventListener('change', callback)
  return () => subscription.remove()
}

function isAppActive() {
  return AppState.currentState === 'active' || AppState.currentState == null
}

export function useBtList() {
  const session = commonStore((state) => state.session)
  const isFocused = useIsFocused()
  const isActive = useSyncExternalStore(subscribeToAppState, isAppActive, isAppActive)
  const [btList, setBtList] = useState<[string, Torrent][]>([])
  const [btTotalInfo, setBtTotalInfo] = useState<ServerState>({})
  const [refresh, refetch] = useReducer((value: number) => value + 1, 0)
  const refetchBtList = useCallback(() => refetch(), [])

  useEffect(() => {
    if (!session || !isFocused || !isActive) {
      setBtTotalInfo({ connection_status: 'Background' })
      return
    }

    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let failures = 0

    async function poll(url: string) {
      try {
        const response = await request<MainData>(url, 'sync/maindata', {
          method: 'GET',
          params: { rid: 0 },
          signal: controller.signal,
        })
        if (controller.signal.aborted || commonStore.getState().session !== session) return
        if (!response?.full_update || typeof response.rid !== 'number') {
          throw new Error('无效的种子列表响应')
        }
        setBtList(Object.entries(response.torrents ?? {}))
        setBtTotalInfo(response.server_state ?? {})
        failures = 0
      } catch (error) {
        const store = commonStore.getState()
        if (controller.signal.aborted || store.session !== session) return
        const status = getHttpStatus(error)
        if (status === 401 || status === 403) {
          store.setSession()
          return
        }
        failures += 1
        setBtTotalInfo({ connection_status: `retrying...(${failures})` })
      }
      if (!controller.signal.aborted) timer = setTimeout(() => void poll(url), 3000)
    }

    void poll(session.url)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [session, isFocused, isActive, refresh])

  return { btList, btTotalInfo, refetchBtList }
}

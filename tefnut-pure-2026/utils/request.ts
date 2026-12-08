import axios, { type AxiosRequestConfig } from 'axios'

const client = axios.create({ timeout: 5000, withCredentials: true })

export function normalizeServerUrl(input: string) {
  const url = input.trim().replace(/\/+$/, '')
  if (!/^https?:\/\/(?:\[[0-9a-f:.]+\]|[a-z0-9._-]+)(?::\d{1,5})?(?:\/[^\s?#\\]*)?$/i.test(url)) {
    throw new Error('请输入有效的 qBittorrent 地址，例如 http://192.168.1.2:8080')
  }
  return url
}

function send<T>(serverUrl: string, endpoint: string, options: AxiosRequestConfig = {}) {
  return client<T>({
    method: 'POST',
    ...options,
    url: `${serverUrl}/api/v2/${endpoint}`,
    headers: {
      Referer: `${serverUrl}/`,
      'Content-Type': 'application/x-www-form-urlencoded',
      ...options.headers,
    },
  })
}

export async function request<T>(
  serverUrl: string,
  endpoint: string,
  options?: AxiosRequestConfig
) {
  return (await send<T>(serverUrl, endpoint, options)).data
}

export function formEncode(fields: Record<string, string>) {
  return Object.entries(fields)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&')
}

export function getHttpStatus(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined
}

export async function loginToServer(
  url: string,
  username: string,
  password: string,
  signal: AbortSignal
) {
  const login = await send<string>(url, 'auth/login', {
    data: formEncode({ username, password }),
    signal,
  })
  const body = typeof login.data === 'string' ? login.data.trim() : ''
  if (login.status !== 204 && body !== 'Ok.') {
    throw new Error(body === 'Fails.' ? '用户名或密码错误' : '服务器返回了无法识别的登录响应')
  }
  const version = await request<string>(url, 'app/version', { method: 'GET', signal })
  const match = typeof version === 'string' && /^v?(\d+)\.\d+/i.exec(version.trim())
  if (!match) throw new Error('无法识别 qBittorrent 版本')
  return Number(match[1])
}

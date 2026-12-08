import * as SecureStore from 'expo-secure-store'

const credentialsKey = 'bt_credentials'
const legacyKeys = ['bt_username', 'bt_password', 'bt_url'] as const

type Credentials = {
  username: string
  password: string
  url: string
}

export async function readCredentials(): Promise<Credentials | undefined> {
  const saved = await SecureStore.getItemAsync(credentialsKey)
  if (saved) {
    const credentials: Credentials = JSON.parse(saved)
    if (
      typeof credentials.username === 'string' &&
      typeof credentials.password === 'string' &&
      typeof credentials.url === 'string'
    )
      return credentials
    throw new Error('无效的登录信息')
  }
  const [username, password, url] = await Promise.all(
    legacyKeys.map((key) => SecureStore.getItemAsync(key))
  )
  if (username && password && url) return { username, password, url }
}

export async function saveCredentials(credentials: Credentials) {
  await SecureStore.setItemAsync(credentialsKey, JSON.stringify(credentials))
}

export async function clearCredentials() {
  // Keep the current credentials authoritative until the legacy fallback is removed.
  await Promise.all(legacyKeys.map((key) => SecureStore.deleteItemAsync(key)))
  await SecureStore.deleteItemAsync(credentialsKey)
}

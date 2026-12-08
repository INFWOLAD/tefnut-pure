import { Pressable, ScrollView, View, Switch, Alert, Linking, Modal, Platform } from 'react-native'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Text } from '@/components/ui/text'
import { Separator } from '@/components/ui/separator'
import { Icon } from '@/components/ui/icon'
import {
  LogOut,
  Link,
  User,
  CalendarSync,
  Info,
  Code2,
  ChevronRight,
  Trash2,
  Cookie,
  Link2,
} from 'lucide-react-native'
import { commonStore } from '@/store/commonStore'
import * as SecureStore from 'expo-secure-store'
import * as React from 'react'
import { request } from '@/utils/request'
import * as Application from 'expo-application'
import { clearCredentials } from '@/utils/accountStorage'
import { DEFAULT_BROWSER_URL, normalizeBrowserAddress } from '@/utils/browserUrl'

export default function SettingsScreen() {
  const session = commonStore((state) => state.session)
  const accountBusy = commonStore((state) => state.accountBusy)
  const browserUrl = commonStore((state) => state.browserUrl)
  const setBrowserUrl = commonStore((state) => state.setBrowserUrl)
  const [autoLogin, setAutoLogin] = React.useState(false)
  const [settingsReady, setSettingsReady] = React.useState(false)
  const [browserUrlInput, setBrowserUrlInput] = React.useState<string | null>(null)
  const appVersion = `${Application.nativeApplicationVersion} (${Application.nativeBuildVersion})`

  React.useEffect(() => {
    let active = true
    async function fetchAutoLogin() {
      try {
        const saved = await SecureStore.getItemAsync('bt_auto_login')
        if (active) setAutoLogin(saved === 'true')
      } catch {
        if (active) Alert.alert('读取设置失败', '无法读取自动登录设置')
      } finally {
        if (active) setSettingsReady(true)
      }
    }
    void fetchAutoLogin()
    return () => {
      active = false
    }
  }, [])

  async function handleAutoLogin(checked: boolean) {
    const account = commonStore.getState()
    if (!account.beginAccountUpdate()) return
    try {
      await SecureStore.setItemAsync('bt_auto_login', checked.toString())
      setAutoLogin(checked)
    } catch {
      Alert.alert('保存失败', '无法更新自动登录设置')
    } finally {
      account.finishAccountUpdate()
    }
  }

  async function handleSetBrowserUrl() {
    let defaultValue = browserUrl
    try {
      defaultValue ||= (await SecureStore.getItemAsync('browser_url')) || DEFAULT_BROWSER_URL
    } catch {
      defaultValue = DEFAULT_BROWSER_URL
    }
    setBrowserUrlInput(defaultValue)
  }

  async function saveBrowserUrl() {
    const nextUrl = normalizeBrowserAddress(browserUrlInput?.trim() || DEFAULT_BROWSER_URL)
    if (!nextUrl) {
      Alert.alert('网址无效', '请输入有效的网址，例如 www.bing.com')
      return
    }
    const account = commonStore.getState()
    if (!account.beginAccountUpdate()) return
    try {
      await SecureStore.setItemAsync('browser_url', nextUrl)
      setBrowserUrl(nextUrl)
      setBrowserUrlInput(null)
    } catch {
      Alert.alert('保存失败', '无法更新默认网址')
    } finally {
      account.finishAccountUpdate()
    }
  }

  async function handleLogout(reset = false) {
    const account = commonStore.getState()
    if (!account.beginAccountUpdate()) return

    let failed = false
    try {
      // Stop local use of the session even if the server is offline.
      try {
        await SecureStore.setItemAsync('bt_auto_login', 'false')
        setAutoLogin(false)
        if (reset) {
          await clearCredentials()
          await SecureStore.deleteItemAsync('browser_url')
          setBrowserUrl(DEFAULT_BROWSER_URL)
        }
      } catch {
        failed = true
      }
      account.setSession()
      if (reset) account.refreshAccount()
      if (account.session) {
        try {
          await request(account.session.url, 'auth/logout')
        } catch {
          if (!reset) Alert.alert('已退出本机登录', '服务器退出请求失败，远程会话可能仍然有效')
        }
      }
      if (failed) Alert.alert('保存失败', '部分本机设置未能更新，请重试')
      else if (reset) Alert.alert('重置成功', '已清除保存的登录信息并恢复默认网址')
    } finally {
      account.finishAccountUpdate()
    }
  }

  function handleReset() {
    Alert.alert('确认重置', '重置会清除已保存的登录信息和默认网址', [
      { text: '取消', style: 'cancel' },
      { text: '确定', style: 'destructive', onPress: () => void handleLogout(true) },
    ])
  }

  async function handleClearCookie() {
    const account = commonStore.getState()
    if (!account.beginAccountUpdate()) return
    try {
      const { default: NitroCookies } = await import('react-native-nitro-cookies')
      account.setSession()
      const cleared = await NitroCookies.clearAll()
      const webCleared = Platform.OS !== 'ios' || (await NitroCookies.clearAll(true))
      if (!cleared || !webCleared) throw new Error('Cookie 清理未完成')
      Alert.alert('清空成功', '浏览器和登录 Cookie 已清空')
    } catch {
      Alert.alert('清空失败', '无法清空全部 Cookie')
    } finally {
      account.finishAccountUpdate()
    }
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="sm:flex-1  justify-center p-4 "
      keyboardDismissMode="interactive">
      <Modal
        visible={browserUrlInput !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setBrowserUrlInput(null)}>
        <View className="flex-1 items-center justify-center bg-black/50 p-6">
          <View className="w-full max-w-sm gap-4 rounded-2xl bg-background p-4">
            <Text className="text-lg font-semibold">默认网址</Text>
            <Input
              accessibilityLabel="默认网址"
              value={browserUrlInput ?? ''}
              placeholder={DEFAULT_BROWSER_URL}
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setBrowserUrlInput}
              onSubmitEditing={saveBrowserUrl}
            />
            <View className="flex-row justify-end gap-2">
              <Button variant="outline" onPress={() => setBrowserUrlInput(null)}>
                <Text>取消</Text>
              </Button>
              <Button disabled={accountBusy} onPress={saveBrowserUrl}>
                <Text>保存</Text>
              </Button>
            </View>
          </View>
        </View>
      </Modal>
      <View className="ml-auto mr-4 flex-row items-center gap-1">
        <Text className="mb-4 text-4xl font-bold text-muted-foreground">Tefnut</Text>
        <Separator orientation="vertical" className="bg-ring/40" />
        <Text className="mt-8 text-sm text-muted-foreground/80">Pure</Text>
      </View>
      <Text className="mb-2 ml-5 font-bold text-muted-foreground">账户</Text>
      <View className="mb-4 w-full rounded-[32px] bg-border px-5">
        <View className="flex-row items-center gap-3 py-3">
          <Icon as={Link} size={20} />
          <Text className="text-lg">登录IP</Text>
          <Text className="ml-auto text-muted-foreground">{session?.url || '未知'}</Text>
        </View>
        <Separator className="ml-8 w-auto bg-ring/40" />
        <View className="flex-row items-center gap-3 py-3">
          <Icon as={User} size={20} />
          <Text className="text-lg">登录账户</Text>
          <Text className="ml-auto text-muted-foreground">{session?.username || '未知'}</Text>
        </View>
        <Separator className="ml-8 w-auto bg-ring/40" />
        <View className="flex-row items-center gap-3 py-3">
          <Icon as={CalendarSync} size={20} />
          <Text className="text-lg">自动登录</Text>
          <Switch
            className="ml-auto"
            value={autoLogin}
            disabled={accountBusy || !settingsReady}
            onValueChange={handleAutoLogin}
          />
        </View>
        {session && (
          <>
            <Separator className="ml-8 w-auto bg-ring/40" />
            <Pressable
              className="flex-row items-center gap-3 py-3"
              disabled={accountBusy}
              onPress={() => {
                Alert.alert('确认退出', '退出登录会同步关闭自动登录,重新登录后可再次开启', [
                  { text: '取消', style: 'cancel' },
                  {
                    text: '确定',
                    style: 'destructive',
                    onPress: () => void handleLogout(),
                  },
                ])
              }}>
              <Icon as={LogOut} size={20} />
              <Text className="text-lg">退出登录</Text>
              <Icon as={ChevronRight} size={24} className="ml-auto text-muted-foreground" />
            </Pressable>
          </>
        )}
      </View>
      <Text className="mb-2 ml-5 font-bold text-muted-foreground">浏览器</Text>
      <View className="mb-4 w-full rounded-[32px] bg-border px-5">
        <Pressable
          className="flex-row items-center gap-3 py-3"
          disabled={accountBusy}
          onPress={handleSetBrowserUrl}>
          <Icon as={Link2} size={20} />
          <Text className="text-lg">设置默认网址</Text>
          <Icon as={ChevronRight} size={24} className="ml-auto text-muted-foreground" />
        </Pressable>
        <Separator className="ml-8 w-auto bg-ring/40" />
        <Pressable
          className="flex-row items-center gap-3 py-3"
          disabled={accountBusy}
          onPress={() => {
            Alert.alert('清空Cookie', '清空浏览器Cookie后会同步清空QBittorent登录Cookie', [
              { text: '取消', style: 'cancel' },
              {
                text: '确定',
                style: 'destructive',
                onPress: handleClearCookie,
              },
            ])
          }}>
          <Icon as={Cookie} size={20} />
          <Text className="text-lg">清空Cookie</Text>
          <Icon as={ChevronRight} size={24} className="ml-auto text-muted-foreground" />
        </Pressable>
      </View>
      <Text className="my-2 ml-5 font-bold text-muted-foreground">系统</Text>
      <View className="mb-4 w-full rounded-[32px] bg-border px-5">
        <View className="flex-row items-center gap-3 py-3">
          <Icon as={Info} size={20} />
          <Text className="text-lg">版本信息</Text>
          <Text className="ml-auto text-muted-foreground">{appVersion}</Text>
        </View>
        <Separator className="ml-8 w-auto bg-ring/40" />
        <Pressable
          className="flex-row items-center gap-3 py-3"
          onPress={() => Linking.openURL('https://github.com/INFWOLAD/tefnut-pure')}>
          <Icon as={Code2} size={20} />
          <Text className="text-lg">查看源码</Text>
          <Icon as={ChevronRight} size={24} className="ml-auto text-muted-foreground" />
        </Pressable>
        <Separator className="ml-8 w-auto bg-ring/40" />
        <Pressable
          className="flex-row items-center gap-3 py-3"
          disabled={accountBusy}
          onPress={handleReset}>
          <Icon as={Trash2} size={20} />
          <Text className="text-lg">重置设置</Text>
          <Icon as={ChevronRight} size={24} className="ml-auto text-muted-foreground" />
        </Pressable>
      </View>
    </ScrollView>
  )
}

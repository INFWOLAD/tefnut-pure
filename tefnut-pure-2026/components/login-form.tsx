// 首次登录
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Text } from '@/components/ui/text'
import { Icon } from '@/components/ui/icon'
import { Loader2 } from 'lucide-react-native'
import * as React from 'react'
import { View } from 'react-native'
import { getHttpStatus, loginToServer, normalizeServerUrl } from '@/utils/request'
import * as SecureStore from 'expo-secure-store'
import { readCredentials, saveCredentials } from '@/utils/accountStorage'
import { commonStore } from '@/store/commonStore'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertCircleIcon } from 'lucide-react-native'
import { Skeleton } from '@/components/ui/skeleton'

export function SignInForm() {
  const [initializing, setInitializing] = React.useState(true)
  const [passwordValue, setPasswordValue] = React.useState('')
  const [userNameValue, setUserNameValue] = React.useState('')
  const [ipValue, setIpValue] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState('')
  const accountBusy = commonStore((state) => state.accountBusy)
  const attempt = React.useRef<AbortController | null>(null)

  const submit = React.useCallback(async (address: string, username: string, password: string) => {
    const account = commonStore.getState()
    if (attempt.current || !account.beginAccountUpdate()) return
    const controller = new AbortController()
    attempt.current = controller
    setLoading(true)
    setErrorMsg('')
    try {
      const url = normalizeServerUrl(address)
      if (!username.trim() || !password) throw new Error('请输入用户名和密码')
      const serverMajor = await loginToServer(url, username, password, controller.signal)
      if (controller.signal.aborted) return
      await saveCredentials({ username, password, url })
      if (!controller.signal.aborted) {
        commonStore.getState().setSession({ username, url, serverMajor })
      }
    } catch (error) {
      if (controller.signal.aborted) return
      const status = getHttpStatus(error)
      if (status === 401) setErrorMsg('用户名或密码错误')
      else if (status === 403) setErrorMsg('服务器拒绝登录，请检查 Web UI 设置或稍后重试')
      else if (error instanceof Error && error.name === 'Error') setErrorMsg(error.message)
      else setErrorMsg('登录失败，请检查服务器地址和网络连接')
    } finally {
      account.finishAccountUpdate()
      if (attempt.current === controller) attempt.current = null
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    let active = true
    async function checkLocalLogin() {
      try {
        const [credentials, autoLogin] = await Promise.all([
          readCredentials(),
          SecureStore.getItemAsync('bt_auto_login'),
        ])
        if (!active || !credentials) return
        const { username, password, url } = credentials
        setIpValue(url)
        setUserNameValue(username)
        setPasswordValue(password)
        if (autoLogin === 'true') await submit(url, username, password)
      } catch {
        if (active) setErrorMsg('无法读取已保存的登录信息，请手动登录')
      } finally {
        if (active) setInitializing(false)
      }
    }
    void checkLocalLogin()
    return () => {
      active = false
      attempt.current?.abort()
      attempt.current = null
    }
  }, [submit])

  function onSubmit() {
    void submit(ipValue, userNameValue, passwordValue)
  }

  return (
    <>
      <View className="px-4" style={{ height: 80 }}>
        <Alert
          variant="destructive"
          style={{ display: errorMsg ? 'flex' : 'none' }}
          icon={AlertCircleIcon}>
          <AlertTitle>登录失败</AlertTitle>
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      </View>
      <View className="gap-6">
        <Card className="border-border/0 shadow-none sm:border-border sm:shadow-sm sm:shadow-black/5">
          <CardHeader>
            <CardTitle className="text-left text-xl">登录QBittorrent</CardTitle>
            <CardDescription className="text-left">
              tefnut依托于本地QBittorent部署，使用前请先确保存在QBittorent相关环境
            </CardDescription>
          </CardHeader>
          <CardContent className="gap-6">
            <View className="gap-6" style={{ display: initializing ? 'none' : 'flex' }}>
              <View className="gap-1.5">
                <Label htmlFor="ip">服务器地址</Label>
                <Input
                  id="ip"
                  placeholder="http://xxx.xxx.xxx.xxx:xxxx"
                  onChangeText={(text) => {
                    setErrorMsg('')
                    setIpValue(text)
                  }}
                  value={ipValue}
                  keyboardType="url"
                  autoComplete="url"
                  autoCapitalize="none"
                  returnKeyType="next"
                  submitBehavior="submit"
                  autoCorrect={false}
                  spellCheck={false}
                  editable={!loading}
                />
              </View>
              <View className="gap-1.5">
                <Label htmlFor="userName">UserName</Label>
                <Input
                  id="userName"
                  placeholder="user"
                  onChangeText={(text) => {
                    setErrorMsg('')
                    setUserNameValue(text)
                  }}
                  value={userNameValue}
                  keyboardType="default"
                  autoComplete="name"
                  autoCapitalize="none"
                  returnKeyType="next"
                  submitBehavior="submit"
                  autoCorrect={false}
                  spellCheck={false}
                  editable={!loading}
                />
              </View>
              <View className="gap-1.5">
                <View className="flex-row items-center">
                  <Label htmlFor="password">Password</Label>
                </View>
                <Input
                  id="password"
                  secureTextEntry
                  onChangeText={(text) => {
                    setErrorMsg('')
                    setPasswordValue(text)
                  }}
                  value={passwordValue}
                  returnKeyType="send"
                  onSubmitEditing={onSubmit}
                  editable={!loading}
                />
              </View>
              <Button disabled={accountBusy} className="w-full" onPress={onSubmit}>
                <View
                  className="pointer-events-none animate-spin"
                  style={{ display: loading ? 'flex' : 'none' }}>
                  <Icon as={Loader2} className="text-primary-foreground" />
                </View>
                <Text>{loading ? '登录中…' : '登录'}</Text>
              </Button>
            </View>
            <View style={{ display: initializing ? 'flex' : 'none' }} className="gap-1.5">
              <View className="flex flex-row items-center gap-4">
                <Skeleton className="h-12 w-12 rounded-full" />
                <View className="gap-2">
                  <Skeleton className="h-4 w-[180px]" />
                  <Skeleton className="h-4 w-[220px]" />
                </View>
              </View>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Text className="mt-8 text-sm text-muted-foreground">正在读取已保存的登录信息…</Text>
            </View>
            <View className="flex-row items-center">
              <Separator className="flex-1" />
              <Text className="px-4 text-sm text-muted-foreground">Tefnut</Text>
              <Separator className="flex-1" />
            </View>
          </CardContent>
        </Card>
      </View>
    </>
  )
}

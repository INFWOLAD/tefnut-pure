import { WebView } from 'react-native-webview'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Keyboard, Linking, Platform, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useColorScheme } from 'nativewind'
import { THEME } from '@/lib/theme'
import * as SecureStore from 'expo-secure-store'
import { getHttpStatus, request } from '@/utils/request'
import { DEFAULT_BROWSER_URL, normalizeBrowserAddress, parseBrowserUrl } from '@/utils/browserUrl'
import { commonStore } from '@/store/commonStore'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Text } from '@/components/ui/text'

export default function BrowserSheet() {
  const { colorScheme } = useColorScheme()
  const backgroundColor = THEME[colorScheme ?? 'light'].background
  const webView = useRef<WebView>(null)
  const currentPage = useRef('')
  const requestedPage = useRef('')
  const initialDefaultApplied = useRef(false)
  const hasDraft = useRef(false)
  const loadFailed = useRef(false)
  const [address, setAddress] = useState('')
  const [addressError, setAddressError] = useState('')
  const [webViewRevision, setWebViewRevision] = useState(0)
  const [loading, setLoading] = useState(false)
  const [firstReady, setFirstReady] = useState(false)
  const [browserUrl, setBrowserUrl] = useState('')
  const defaultUrl = commonStore((state) => state.browserUrl)
  const session = commonStore((state) => state.session)
  const submissions = useMemo(
    () => ({
      pending: new Set<string>(),
      added: new Set<string>(),
    }),
    [session]
  )

  useEffect(() => {
    let active = true
    async function loadDefaultUrl() {
      let storedUrl: string | null = null
      try {
        storedUrl = await SecureStore.getItemAsync('browser_url')
      } catch {
        // The browser can still open its default page without local storage.
      }
      const store = commonStore.getState()
      if (active && !store.browserUrl) {
        store.setBrowserUrl(
          (storedUrl && normalizeBrowserAddress(storedUrl)) || DEFAULT_BROWSER_URL
        )
      }
    }
    void loadDefaultUrl()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!defaultUrl) return
    const skipInitialDefault = !initialDefaultApplied.current && !!requestedPage.current
    initialDefaultApplied.current = true
    if (skipInitialDefault) return
    requestedPage.current = defaultUrl
    setBrowserUrl(defaultUrl)
    if (!hasDraft.current) setAddress(defaultUrl)
  }, [defaultUrl])

  function openAddress(input: string) {
    const url = normalizeBrowserAddress(input)
    if (!url) {
      setAddressError('请输入有效的网址，例如 www.bing.com')
      return
    }
    setAddressError('')
    hasDraft.current = false
    setAddress(url)
    Keyboard.dismiss()

    if (Platform.OS === 'web') {
      requestedPage.current = url
      void Linking.openURL(url).catch(() => setAddressError('无法打开该网址'))
      return
    }

    if (loadFailed.current && (currentPage.current === url || requestedPage.current === url)) {
      requestedPage.current = url
      setBrowserUrl(url)
      setWebViewRevision((revision) => revision + 1)
      return
    }
    if (currentPage.current === url) {
      webView.current?.reload()
      return
    }
    if (requestedPage.current === url && webView.current && currentPage.current) {
      // The source prop is unchanged if the current page followed a link or redirect.
      webView.current.injectJavaScript(`window.location.assign(${JSON.stringify(url)}); true;`)
      return
    }

    requestedPage.current = url
    setBrowserUrl(url)
  }

  function handleMagnet(input: string) {
    const magnet = input.trim()
    if (
      !/^magnet:\?[^\s\x00-\x1f\x7f]+$/i.test(magnet) ||
      !/[?&]xt=urn(?::|%3a)(?:btih|btmh)(?::|%3a)[a-z0-9]+(?:&|$)/i.test(magnet)
    )
      return

    if (!session || commonStore.getState().session !== session) {
      Alert.alert('请先登录', '登录 qBittorrent 后即可添加磁力链接')
      return
    }
    if (submissions.added.has(magnet)) {
      Alert.alert('提示', '该磁力链接已添加')
      return
    }
    if (submissions.pending.size > 0) return

    async function submitMagnet() {
      try {
        if (!session || commonStore.getState().session !== session) return
        const formData = new FormData()
        formData.append('urls', magnet)
        const response = await request<string | { success_count?: number; pending_count?: number }>(
          session.url,
          'torrents/add',
          {
            data: formData,
          }
        )
        if (commonStore.getState().session !== session) return
        const pending = typeof response === 'object' && (response?.pending_count ?? 0) > 0
        const added =
          typeof response === 'string'
            ? response.trim() === 'Ok.'
            : (response?.success_count ?? 0) > 0
        if (!added && !pending) throw new Error('无效的任务添加响应')
        submissions.added.add(magnet)
        Alert.alert('提示', added ? '任务添加成功' : '服务器已接受添加请求')
      } catch (error) {
        if (commonStore.getState().session !== session) return
        Alert.alert(
          '添加失败',
          getHttpStatus(error) === 409
            ? '服务器未添加任务，链接可能已存在'
            : '请检查连接或链接后重试'
        )
      } finally {
        submissions.pending.delete(magnet)
      }
    }

    submissions.pending.add(magnet)
    Alert.alert('添加磁力链接', magnet, [
      { text: '取消', style: 'cancel', onPress: () => submissions.pending.delete(magnet) },
      { text: '添加', onPress: () => void submitMagnet() },
    ])
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} className="flex-1 bg-background">
      <View className="gap-1 border-b border-border px-3 py-2">
        <View className="flex-row items-center gap-2">
          <Input
            className="flex-1"
            accessibilityLabel="浏览器地址"
            placeholder="输入网址"
            value={address}
            onChangeText={(text) => {
              hasDraft.current = true
              setAddress(text)
              setAddressError('')
            }}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            keyboardType="url"
            returnKeyType="go"
            selectTextOnFocus
            submitBehavior="submit"
            onSubmitEditing={({ nativeEvent }) => openAddress(nativeEvent.text)}
          />
          <Button onPress={() => openAddress(address)}>
            <Text>{Platform.OS === 'web' ? '在新标签页打开' : '前往'}</Text>
          </Button>
        </View>
        {!!addressError && (
          <Text accessibilityLiveRegion="polite" className="text-sm text-destructive">
            {addressError}
          </Text>
        )}
      </View>
      <View className="flex-1">
        {/* 加载条 */}
        <View
          style={{ display: loading && firstReady ? 'flex' : 'none' }}
          className="h-1 w-full animate-pulse bg-blue-400"
        />
        {Platform.OS !== 'web' && browserUrl && (
          <WebView
            key={webViewRevision}
            ref={webView}
            webviewDebuggingEnabled={__DEV__}
            style={{ backgroundColor }}
            containerStyle={{ backgroundColor }}
            source={{ uri: browserUrl }}
            pullToRefreshEnabled={true}
            onLoadStart={() => {
              loadFailed.current = false
              setLoading(true)
            }}
            onLoadEnd={() => {
              setLoading(false)
              setFirstReady(true)
            }}
            onError={({ nativeEvent }) => {
              loadFailed.current = true
              currentPage.current = parseBrowserUrl(nativeEvent.url || '') ?? requestedPage.current
              if (!hasDraft.current) setAddress(currentPage.current)
            }}
            onNavigationStateChange={({ url, loading: pageLoading }) => {
              const pageUrl = parseBrowserUrl(url)
              if (!pageUrl) return
              currentPage.current = pageUrl
              if (!pageLoading && !hasDraft.current) setAddress(pageUrl)
            }}
            renderError={() => (
              <View className="flex-1 items-center justify-center gap-3 px-6">
                <Text>无法加载网页</Text>
                <Button
                  variant="outline"
                  onPress={() => openAddress(currentPage.current || browserUrl)}>
                  <Text>重试</Text>
                </Button>
              </View>
            )}
            startInLoadingState={true}
            renderLoading={() => (
              <View className="h-full w-full items-center justify-center">
                <View className="gap-2">
                  <Skeleton className="h-20 w-[300px]" />
                  <Skeleton className="h-8 w-[280px]" />
                  <Skeleton className="h-4 w-[250px]" />
                  <Skeleton className="h-4 w-[230px]" />
                  <Skeleton className="h-4 w-[200px]" />
                  <Skeleton className="h-4 w-[200px]" />
                </View>
              </View>
            )}
            onMessage={(event) => handleMagnet(event.nativeEvent.data)}
            sharedCookiesEnabled={true}
            allowsBackForwardNavigationGestures={true}
            injectedJavaScript={`
            document.addEventListener('click', function(e) {
              const link = e.target.closest?.('a');
              if (link && link.href.startsWith('magnet:')) {
                e.preventDefault();
                window.ReactNativeWebView.postMessage(link.href);
              }
            });
            document.addEventListener('copy', function() {
              const selection = window.getSelection()?.toString();
              if (selection && selection.startsWith('magnet:')) {
                window.ReactNativeWebView.postMessage(selection);
              }
            });
            true;
          `}
          />
        )}
      </View>
    </SafeAreaView>
  )
}

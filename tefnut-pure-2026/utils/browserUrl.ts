export const DEFAULT_BROWSER_URL = 'https://www.bing.com'

export function parseBrowserUrl(input: string) {
  const url = input.trim()
  if (/[\s\\\x00-\x1f\x7f]/.test(url)) return undefined
  const match =
    /^https?:\/\/(?:\[[\da-f:.]+\]|[\w\u00a1-\uffff-]+(?:\.[\w\u00a1-\uffff-]+)*\.?)(?::(\d{1,5}))?(?:[/?#].*)?$/i.exec(
      url
    )
  if (!match || (match[1] && (Number(match[1]) < 1 || Number(match[1]) > 65535))) {
    return undefined
  }
  return url
}

export function normalizeBrowserAddress(input: string) {
  const address = input.trim()
  if (!address || address.startsWith('/')) return undefined
  if (/^https?:\/\//i.test(address)) return parseBrowserUrl(address)
  return parseBrowserUrl(`https://${address}`)
}

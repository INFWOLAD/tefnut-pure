import { commonStore } from '@/store/commonStore'
import SignInScreen from '@/components/home/loginForm'
import BtList from '@/components/home/btList'

export default function Screen() {
  const session = commonStore((state) => state.session)
  const accountRevision = commonStore((state) => state.accountRevision)
  return session ? <BtList key={session.url} /> : <SignInScreen key={accountRevision} />
}

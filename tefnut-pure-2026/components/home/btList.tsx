import { View, ScrollView, Pressable, Alert, Modal } from 'react-native'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Text } from '@/components/ui/text'
import { Badge } from '@/components/ui/badge'
import { useBtList } from '@/hooks/useBtList'
import { commonStore } from '@/store/commonStore'
import { Icon } from '@/components/ui/icon'
import {
  ArrowDown,
  ArrowDownCircle,
  ArrowRightCircle,
  ArrowUp,
  ArrowUpCircle,
  FileScan,
  Link,
} from 'lucide-react-native'
import { formEncode, request } from '@/utils/request'

type TorrentAction = {
  text: string
  onPress: () => void
  style?: 'destructive'
}

const stateMap: { [key: string]: string } = {
  error: '错误',
  pausedUP: '上传已暂停',
  pausedDL: '下载已暂停',
  stoppedUP: '上传已停止',
  stoppedDL: '下载已停止',
  queuedUP: '排队上传',
  queuedDL: '排队下载',
  checkingUP: '检查上传',
  checkingDL: '检查下载',
  downloading: '下载中',
  stalledDL: '下载停滞',
  checkingResumeData: '检查恢复数据',
  moving: '移动中',
  uploading: '上传中',
  stalledUP: '上传停滞',
  unknown: '未知状态',
}

export default function BtList() {
  const [selectedTorrent, setSelectedTorrent] = useState<{
    name: string
    state: string
    hash: string
  }>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const session = commonStore((state) => state.session)
  const { btList, btTotalInfo, refetchBtList } = useBtList()

  async function handleBtAction(hash: string, action: string, deleteFiles = false) {
    closeTorrentMenu()
    if (!session || commonStore.getState().session !== session) return
    try {
      const fields: Record<string, string> = { hashes: hash }
      if (action === 'delete') fields.deleteFiles = String(deleteFiles)
      await request(session.url, `torrents/${action}`, { data: formEncode(fields) })
      if (commonStore.getState().session === session) refetchBtList()
    } catch {
      Alert.alert('操作失败', '请检查连接后重试')
    }
  }

  function closeTorrentMenu() {
    setSelectedTorrent(undefined)
    setConfirmDelete(false)
  }

  function actionListBtn(btState: string, hash: string): TorrentAction[] {
    const actionButtons: TorrentAction[] = []
    const modern = (session?.serverMajor ?? 4) >= 5

    if (
      ['downloading', 'stalledDL', 'queuedDL', 'metaDL', 'forcedDL', 'forcedMetaDL'].includes(
        btState
      )
    ) {
      actionButtons.push({
        text: '暂停下载',
        onPress: () => handleBtAction(hash, modern ? 'stop' : 'pause'),
      })
    } else if (btState === 'pausedDL' || btState === 'stoppedDL') {
      actionButtons.push({
        text: '继续下载',
        onPress: () => handleBtAction(hash, modern ? 'start' : 'resume'),
      })
    }
    const otherActions: TorrentAction[] = [
      {
        text: '重新检查',
        onPress: () => handleBtAction(hash, 'recheck'),
      },
      {
        text: '重新播报',
        onPress: () => handleBtAction(hash, 'reannounce'),
      },
      {
        text: '删除任务',
        style: 'destructive',
        onPress: () => setConfirmDelete(true),
      },
    ]
    actionButtons.push(...otherActions)
    return actionButtons
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="sm:flex-1 m-safe justify-center px-4"
      keyboardDismissMode="interactive">
      <Modal
        visible={!!selectedTorrent}
        transparent
        animationType="fade"
        onRequestClose={closeTorrentMenu}>
        <View className="flex-1 items-center justify-center bg-black/50 p-6">
          <View className="w-full max-w-sm gap-2 rounded-2xl bg-background p-4">
            <Text className="mb-2 text-lg font-semibold" numberOfLines={2}>
              {selectedTorrent?.name}
            </Text>
            {selectedTorrent &&
              (confirmDelete ? (
                <>
                  <Text className="mb-2">删除任务将同步删除本地文件。</Text>
                  <Button
                    variant="destructive"
                    onPress={() => {
                      void handleBtAction(selectedTorrent.hash, 'delete', true)
                    }}>
                    <Text>确认删除</Text>
                  </Button>
                </>
              ) : (
                actionListBtn(selectedTorrent.state, selectedTorrent.hash).map((action) => (
                  <Button
                    key={action.text}
                    variant={action.style === 'destructive' ? 'destructive' : 'outline'}
                    onPress={action.onPress}>
                    <Text>{action.text}</Text>
                  </Button>
                ))
              ))}
            <Button variant="ghost" onPress={closeTorrentMenu}>
              <Text>取消</Text>
            </Button>
          </View>
        </View>
      </Modal>
      <View className="mb-4 w-full flex-row items-center justify-around gap-4">
        <View className="flex-row items-center gap-2">
          <Icon as={Link} size={12} />
          <Text className="text-[12px] text-muted-foreground">
            {btTotalInfo?.connection_status
              ? btTotalInfo?.connection_status.toUpperCase()
              : 'UNKNOWN'}{' '}
            [{btList?.length || 0}]
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Icon as={ArrowDownCircle} size={12} />
          <Text className="text-[12px] text-muted-foreground">
            {((btTotalInfo?.dl_info_speed || 0) / 1024 / 1024)?.toFixed(2)} MB/s
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Icon as={ArrowUpCircle} size={12} />
          <Text className="text-[12px] text-muted-foreground">
            {((btTotalInfo?.up_info_speed || 0) / 1024 / 1024)?.toFixed(2)} MB/s
          </Text>
        </View>
      </View>
      {btList && btList.length > 0 && (
        <View className="mb-safe w-full max-w-sm">
          {btList.map(([hash, bt]) => (
            <Pressable
              key={hash}
              className="mb-4 w-full rounded-[28px] bg-muted p-4"
              onPress={() => setSelectedTorrent({ name: bt.name, state: bt.state, hash })}>
              <Text className="text-[12px] text-muted-foreground">
                {`${new Date(bt.added_on * 1000).toLocaleString()} - ${bt.num_seeds} seeds`}
              </Text>
              <Text className="flex-1 flex-row text-[16px]" numberOfLines={1} ellipsizeMode="tail">
                {bt.name}
              </Text>
              <View className="flex-row items-center gap-2">
                <View>
                  <View className="flex-row items-center gap-2">
                    <Text className="text-[12px] text-muted-foreground">
                      ETA: {bt.dlspeed > 0 ? `${(bt.eta / 60 / 60).toFixed(2)}hrs` : '--'}
                    </Text>
                    <Text className="text-[12px] text-muted-foreground">
                      ACT: {(bt.time_active / 60 / 60).toFixed(2)} hrs
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <Text className="text-[12px] text-muted-foreground">
                      T: {(bt.size / 1024 / 1024 / 1024).toFixed(2)} GB
                    </Text>
                    <Progress value={bt.progress * 100} className="w-1/2" />
                  </View>
                  <View className="flex-row items-center">
                    <Badge
                      variant={
                        bt.state === 'downloading'
                          ? 'secondary'
                          : ['pausedDL', 'stoppedDL'].includes(bt.state)
                            ? 'default'
                            : 'outline'
                      }
                      className={`mr-1 h-[14px] px-1 py-0 ${bt.state === 'downloading' ? 'bg-green-500/20 text-green-500' : ''}`}>
                      <Text className="text-[10px]">{stateMap[bt.state] || bt.state}</Text>
                    </Badge>
                    <View
                      className="mx-1 flex-row items-center"
                      style={{ display: bt.upspeed > 0 ? 'flex' : 'none' }}>
                      <Icon as={ArrowUp} size={12} />
                      <Text className="text-[12px] text-muted-foreground">
                        {(bt.upspeed / 1024 / 1024).toFixed(2)} MB/s
                      </Text>
                    </View>
                    <View
                      className="mx-1 flex-row items-center"
                      style={{ display: bt.dlspeed > 0 ? 'flex' : 'none' }}>
                      <Icon as={ArrowDown} size={12} />
                      <Text className="text-[12px] text-muted-foreground">
                        {(bt.dlspeed / 1024 / 1024).toFixed(2)} MB/s
                      </Text>
                    </View>
                  </View>
                </View>
                <View className="ml-auto flex-row justify-center gap-4">
                  <Icon as={ArrowRightCircle} size={20} className="text-primary/70" />
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      )}
      {!btList || btList.length === 0 ? (
        <View className="w-full items-center justify-center gap-4 pt-60">
          <Icon as={FileScan} size={48} className="text-muted-foreground/70" />
          <Text className="text-sm text-muted-foreground">暂无磁力链接任务</Text>
        </View>
      ) : null}
    </ScrollView>
  )
}

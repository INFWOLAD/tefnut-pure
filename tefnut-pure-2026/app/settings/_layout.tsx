import { Stack } from 'expo-router'
import { useColorScheme } from 'nativewind'
import { THEME } from '@/lib/theme'

export default function SearchLayout() {
  const { colorScheme } = useColorScheme()
  const backgroundColor = THEME[colorScheme ?? 'light'].background

  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor } }}>
      <Stack.Screen
        name="index"
        options={{
          title: '',
          header: () => null,
        }}
      />
    </Stack>
  )
}

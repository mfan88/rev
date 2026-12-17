/**
 * Pair this device with the rev server. On the server, `node src/cli.ts pair` prints a one-time
 * code; entering it here trades it for a device key kept in the Keychain. Shared foundation:
 * streams do not edit this screen.
 */
import { useState } from 'react'
import { Platform, StyleSheet, TextInput, View } from 'react-native'
import { Button, Screen, Text, Wordmark } from '@/components'
import { DEFAULT_API_URL } from '@/constants'
import { useTheme } from '@/hooks/use-theme'
import { useSession } from '@/lib/session-context'
import { radius, space, type as typeRamp } from '@/theme/tokens'

export function Pair() {
  const { pair } = useSession()
  const { colors } = useTheme()
  const [baseUrl, setBaseUrl] = useState(DEFAULT_API_URL)
  const [code, setCode] = useState('')
  const [name, setName] = useState(Platform.OS === 'ios' ? 'iPhone' : 'Mac')
  const [accessId, setAccessId] = useState('')
  const [accessSecret, setAccessSecret] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await pair({
        baseUrl,
        code,
        name,
        access:
          accessId && accessSecret
            ? { id: accessId.trim(), secret: accessSecret.trim() }
            : undefined,
      })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const input = [
    typeRamp.bodyLg,
    styles.input,
    {
      color: colors.textPrimary,
      backgroundColor: colors.bgSurface,
      borderColor: colors.borderDefault,
    },
  ]
  const field = (label: string, el: React.ReactNode) => (
    <View style={styles.field}>
      <Text variant="labelMd" color="textSecondary">
        {label}
      </Text>
      {el}
    </View>
  )

  return (
    <Screen>
      <View style={styles.body}>
        <Wordmark />
        <Text variant="h1">Pair this device</Text>
        <Text color="textSecondary">
          Run `node src/cli.ts pair` on the server and enter the code it prints.
        </Text>
        {field(
          'Pairing code',
          <TextInput
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
            style={input}
          />,
        )}
        {field('Device name', <TextInput value={name} onChangeText={setName} style={input} />)}
        {field(
          'Server',
          <TextInput
            value={baseUrl}
            onChangeText={setBaseUrl}
            autoCapitalize="none"
            keyboardType="url"
            style={input}
          />,
        )}
        {field(
          'Access client ID (outside the home network)',
          <TextInput
            value={accessId}
            onChangeText={setAccessId}
            autoCapitalize="none"
            style={input}
          />,
        )}
        {field(
          'Access client secret',
          <TextInput
            value={accessSecret}
            onChangeText={setAccessSecret}
            autoCapitalize="none"
            secureTextEntry
            style={input}
          />,
        )}
        {error && <Text color="dangerDefault">{error}</Text>}
        <Button
          label={busy ? 'Pairing…' : 'Pair'}
          onPress={submit}
          disabled={busy || !code.trim()}
        />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  body: { padding: space[20], gap: space[16] },
  field: { gap: space[4] },
  input: {
    height: 48,
    paddingHorizontal: space[16],
    borderWidth: 1,
    borderRadius: radius.lg,
  },
})

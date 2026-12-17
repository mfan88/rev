/** Device secrets on iOS: the Keychain, through expo-secure-store. */
import * as SecureStore from 'expo-secure-store'

export const secureStorage = {
  get: (k: string) => SecureStore.getItemAsync(k),
  set: (k: string, v: string) =>
    SecureStore.setItemAsync(k, v, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }),
  remove: (k: string) => SecureStore.deleteItemAsync(k),
}

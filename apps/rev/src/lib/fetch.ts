/** Native fetch that can stream response bodies (needed by `/chat` SSE). */
import { fetch as expoFetch } from 'expo/fetch'

export const streamingFetch = expoFetch as unknown as typeof fetch

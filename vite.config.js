import { Buffer } from 'node:buffer'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

function isServiceRoleKey(key) {
  if (key.startsWith('sb_secret_')) return true

  const payload = key.split('.')[1]
  if (!payload) return false

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(Buffer.from(normalized, 'base64').toString('utf8'))
    return claims.role === 'service_role'
  } catch {
    return false
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  if (isServiceRoleKey(env.VITE_SUPABASE_ANON_KEY || '')) {
    throw new Error(
      'A service-role key cannot be used in a VITE_ variable. Use the Supabase anon/publishable key.'
    )
  }

  return {
    plugins: [react()],
  }
})

import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const cloudConfigured = Boolean(url && publishableKey)
export const supabase = cloudConfigured ? createClient(url!, publishableKey!) : null

export const CLOUD_BUCKET = 'nodus-backups'
export const CLOUD_MAX_BACKUPS = 5
export const CLOUD_MAX_FILE_BYTES = 100 * 1024 * 1024

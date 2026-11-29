import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'

const USERNAME_PATTERN = /^[a-z0-9][a-z0-9_]{2,23}$/
const AUTH_DOMAIN = 'accounts.nodus.invalid'

export function normalizeUsername(value: string): string {
  return value.trim().normalize('NFKC').toLowerCase()
}

export function validateUsername(value: string): string | null {
  const username = normalizeUsername(value)
  if (!USERNAME_PATTERN.test(username)) return '3 à 24 caractères : lettres, chiffres et underscores, sans underscore au début.'
  return null
}

/** Email technique interne, jamais affiché ni utilisé comme adresse de contact. */
function usernameEmail(username: string): string {
  return `${username}@${AUTH_DOMAIN}`
}

export function getUsername(user: User | null): string {
  const username = user?.user_metadata?.username
  return typeof username === 'string' ? username : 'Compte NODUS'
}

export async function signUp(usernameInput: string, password: string) {
  if (!supabase) throw new Error('NODUS Cloud n’est pas configuré.')
  const username = normalizeUsername(usernameInput)
  const validation = validateUsername(username)
  if (validation) throw new Error(validation)
  if (password.length < 8) throw new Error('Le mot de passe doit contenir au moins 8 caractères.')
  const { data, error } = await supabase.auth.signUp({
    email: usernameEmail(username),
    password,
    options: { data: { username } },
  })
  if (error) throw new Error('Inscription impossible : ce nom d’utilisateur est peut-être déjà utilisé ou la configuration Auth est incorrecte.')
  if (!data.session) {
    throw new Error('Inscription reçue, mais la confirmation email est activée. Désactivez-la dans Supabase Auth pour le login sans email de NODUS.')
  }
  return data
}

export async function signIn(usernameInput: string, password: string) {
  if (!supabase) throw new Error('NODUS Cloud n’est pas configuré.')
  const username = normalizeUsername(usernameInput)
  const validation = validateUsername(username)
  if (validation) throw new Error(validation)
  const { data, error } = await supabase.auth.signInWithPassword({ email: usernameEmail(username), password })
  if (error) throw new Error('Nom d’utilisateur ou mot de passe incorrect.')
  return data
}

export async function signOut() {
  if (!supabase) return
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error(error.message)
}

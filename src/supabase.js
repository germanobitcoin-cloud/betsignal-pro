// ============================================================
// supabase.js — Cole este arquivo em /src/supabase.js
// Substitua as variáveis abaixo com os dados do seu projeto
// ============================================================

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://kgfwyvjiepbtddiuigad.supabase.co'        // ← cole aqui
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtnZnd5dmppZXBidGRkaXVpZ2FkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0MDYyNjQsImV4cCI6MjA5NDk4MjI2NH0.8BWM2Uj7Wu6RJ3gRGNhUiAO0dhDbWWlU3wynSFSXxYE'                    // ← cole aqui

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

// ── Jogos ────────────────────────────────────────────────────
export const getGames = async () => {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export const addGame = async (game) => {
  const { data, error } = await supabase
    .from('games')
    .insert([game])
    .select()
    .single()
  if (error) throw error
  return data
}

export const updateGame = async (id, updates) => {
  const { data, error } = await supabase
    .from('games')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export const deleteGame = async (id) => {
  const { error } = await supabase
    .from('games')
    .delete()
    .eq('id', id)
  if (error) throw error
}

export const updateGameStatus = async (id, status) => {
  return updateGame(id, { status, updated_at: new Date().toISOString() })
}

// ── Usuários ─────────────────────────────────────────────────
export const getUsers = async () => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export const signUp = async (email, password, name) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } }
  })
  if (error) throw error
  return data
}

export const signIn = async (email, password) => {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export const signOut = async () => {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export const getSession = async () => {
  const { data } = await supabase.auth.getSession()
  return data.session
}

// ── Histórico ─────────────────────────────────────────────────
export const getHistory = async () => {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .in('status', ['won', 'lost'])
    .order('updated_at', { ascending: false })
  if (error) throw error
  return data
}

export const getStats = async () => {
  const { data, error } = await supabase.from('games').select('status')
  if (error) throw error
  const won  = data.filter(g => g.status === 'won').length
  const lost = data.filter(g => g.status === 'lost').length
  const total = data.length
  const rate  = won + lost > 0 ? Math.round((won / (won + lost)) * 100) : 0
  return { total, won, lost, pending: data.filter(g => g.status === 'pending').length, rate }
}
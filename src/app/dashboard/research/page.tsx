import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ResearchClient from './client'

export const dynamic = 'force-dynamic'

export default async function ResearchPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) redirect('/login')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  return <ResearchClient />
}
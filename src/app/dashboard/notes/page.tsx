import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Note } from '@/types/note'
import {
  createNoteAction,
  deleteNoteAction,
  listNotesAction,
} from '../actions-notes'

export const dynamic = 'force-dynamic'

export default async function NotesPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) redirect('/login')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const notes = await listNotesAction()

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 20px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'center', marginBottom: 28 }}>
        <div>
          <div style={{ color: '#8b949e', fontSize: 13, letterSpacing: 1 }}>PERSONAL OS</div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 34 }}>Notes</h1>
          <p style={{ color: '#8b949e', margin: 0 }}>Capture your thoughts and ideas.</p>
        </div>
        <a href="/dashboard" style={{ background: '#f4f4f5', color: '#090a0c', borderRadius: 10, padding: '10px 14px', fontWeight: 700, textDecoration: 'none' }}>← Back to dashboard</a>
      </header>

      <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 22, marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>Notes</h2>
        </div>
        {notes.length === 0 ? (
          <p style={{ color: '#8b949e' }}>No notes yet. Create your first note below.</p>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {(notes as Note[]).map((note) => (
              <div key={note.id} style={{ border: '1px solid #24282f', borderRadius: 12, padding: 16, background: '#0d1014' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
                  <h3 style={{ margin: 0, color: '#f4f4f5', fontSize: 18 }}>{note.title || '(Untitled)'}</h3>
                  <form action={deleteNoteAction} method="POST" style={{ margin: 0 }}>
                    <input name="id" value={note.id} />
                    <button type="submit" style={{ background: 'transparent', color: '#ff7b72', border: '1px solid #ff7b72', borderRadius: 8, padding: '6px 10px', fontSize: 12, cursor: 'pointer' }}>Delete</button>
                  </form>
                </div>
                <div style={{ color: '#c9d1d9', whiteSpace: 'pre-wrap', fontSize: 15, lineHeight: 1.6 }}>{note.content}</div>
                {note.tags && note.tags.length > 0 && (
                  <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {note.tags.map((tag) => (
                      <span key={tag} style={{ fontSize: 11, color: '#8b949e', border: '1px solid #303640', borderRadius: 6, padding: '2px 8px' }}>{tag}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={{ border: '1px solid #24282f', borderRadius: 16, background: '#111419', padding: 22 }}>
        <h2 style={{ margin: '0 0 14px 0' }}>Create note</h2>
        <form action={createNoteAction} method="POST" style={{ display: 'grid', gap: 10 }}>
          <input name="title" placeholder="Title (optional)" aria-label="Note title" style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 9, padding: 10 }} />
          <textarea name="content" placeholder="Write your note…" rows={6} required aria-label="Note content" style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 9, padding: 10, fontFamily: 'inherit' }} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input name="tags" placeholder="Tags (comma separated)" aria-label="Tags" style={{ background: '#0b0d10', color: '#f4f4f5', border: '1px solid #303640', borderRadius: 9, padding: 8, flex: 1 }} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#c9d1d9', margin: 0 }}>
              <input name="is_public" type="checkbox" defaultValue="false" />
              Public
            </label>
          </div>
          <button type="submit" style={{ background: '#f4f4f5', color: '#090a0c', border: 0, borderRadius: 9, padding: '10px 14px', fontWeight: 700 }}>Create note</button>
        </form>
      </section>
    </main>
  )
}
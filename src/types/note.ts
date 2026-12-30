export type Note = {
  id: string
  user_id: string
  title: string | null
  content: string
  is_public: boolean
  tags: string[]
  created_at: string
  updated_at: string
}

export type CreateNoteInput = {
  title?: string
  content: string
  is_public?: boolean
  tags?: string[]
}
export type Tag = {
  id: string
  user_id: string
  name: string
  color: string
  created_at: string
}

export type CreateTagInput = {
  name: string
  color?: string
}

export type TaskWithTags = {
  id: string
  tags: Tag[]
}
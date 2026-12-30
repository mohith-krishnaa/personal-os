export type Project = {
  id: string
  user_id: string
  title: string
  color: string
  created_at: string
  updated_at: string
}

export type CreateProjectInput = {
  title: string
  color?: string
}
export type Subtask = {
  id: string
  user_id: string
  task_id: string | null
  title: string
  completed: boolean
  order_index: number
  created_at: string
  updated_at: string
}

export type CreateSubtaskInput = {
  title: string
  task_id?: string
}
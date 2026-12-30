export type ChecklistItem = {
  id: string
  task_id: string
  title: string
  completed: boolean
  order_index: number
  created_at: string
  updated_at: string
}

export type CreateChecklistInput = {
  title: string
}
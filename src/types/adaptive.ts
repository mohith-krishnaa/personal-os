export type TaskDuration = {
  id: string
  task_id: string
  user_id: string
  estimated_minutes: number | null
  actual_minutes: number | null
  completed_at: string | null
  created_at: string
  updated_at: string
}

export type WorkloadPrediction = {
  date: string
  predicted_minutes: number
  confidence: number
  task_count: number
}

export type OverloadRisk = {
  date: string
  risk_level: 'low' | 'medium' | 'high'
  reason: string
  estimated_load_minutes: number
  capacity_minutes: number
}

export type AdaptiveSuggestion = {
  id: string
  type: 'reschedule' | 'break_down' | 'delegate' | 'extend'
  task_id: string
  title: string
  reason: string
  suggested_due_at: string | null
  created_at: string
}

export type ProductivityPattern = {
  hour_of_day: number
  day_of_week: number
  completion_rate: number
  avg_duration_minutes: number
  task_count: number
}
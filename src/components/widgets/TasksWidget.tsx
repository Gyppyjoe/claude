'use client'

import { useEffect, useState } from 'react'
import type { Task } from '@/lib/integrations/base'

interface TasksResponse {
  tasks: Task[]
  connected: boolean
  error?: string
}

const PRIORITY_CONFIG = {
  4: { label: 'P1', color: 'text-red-400', bg: 'bg-red-950/50', border: 'border-red-800' },
  3: { label: 'P2', color: 'text-orange-400', bg: 'bg-orange-950/50', border: 'border-orange-800' },
  2: { label: 'P3', color: 'text-blue-400', bg: 'bg-blue-950/50', border: 'border-blue-800' },
  1: { label: 'P4', color: 'text-gray-500', bg: 'bg-gray-800/50', border: 'border-gray-700' },
  0: { label: '', color: 'text-gray-500', bg: 'bg-gray-800/50', border: 'border-gray-700' },
}

function formatDue(due?: string): string | null {
  if (!due) return null
  try {
    const date = new Date(due + 'T00:00:00')
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const diff = Math.floor((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

    if (diff < 0) return `${Math.abs(diff)}d overdue`
    if (diff === 0) return 'Today'
    if (diff === 1) return 'Tomorrow'
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  } catch {
    return due
  }
}

function isOverdue(due?: string): boolean {
  if (!due) return false
  try {
    const date = new Date(due + 'T23:59:59')
    return date < new Date()
  } catch {
    return false
  }
}

function SkeletonLoader() {
  return (
    <div className="space-y-2 animate-pulse">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-12 bg-gray-800 rounded-lg" />
      ))}
    </div>
  )
}

export default function TasksWidget() {
  const [data, setData] = useState<TasksResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/widgets/tasks')
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ tasks: [], connected: false, error: 'Network error' }))
      .finally(() => setLoading(false))
  }, [])

  const overdueTasks = data?.tasks.filter((t) => isOverdue(t.due)) || []
  const todayTasks = data?.tasks.filter((t) => !isOverdue(t.due)) || []

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
          <span>✅</span>
          Tasks
        </h2>
        {data?.connected && data.tasks.length > 0 && (
          <span className="text-xs bg-red-900/50 text-red-400 px-2 py-0.5 rounded-full border border-red-800">
            {data.tasks.length}
          </span>
        )}
      </div>

      {loading && <SkeletonLoader />}

      {!loading && !data?.connected && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="text-4xl mb-3">✅</div>
          <p className="text-gray-400 text-sm mb-4">Connect Todoist to see your tasks</p>
          <a
            href="/api/integrations/connect/todoist"
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm rounded-lg transition-colors"
          >
            Connect Todoist
          </a>
        </div>
      )}

      {!loading && data?.connected && data.error && (
        <div className="text-red-400 text-sm p-3 bg-red-950/30 rounded-lg">
          Error: {data.error}
        </div>
      )}

      {!loading && data?.connected && !data.error && data.tasks.length === 0 && (
        <div className="text-center py-8 text-gray-500 text-sm">
          No tasks due today
        </div>
      )}

      {!loading && data?.connected && !data.error && data.tasks.length > 0 && (
        <div className="space-y-4">
          {overdueTasks.length > 0 && (
            <div>
              <div className="text-xs font-medium text-red-500 uppercase tracking-wide mb-2">
                Overdue
              </div>
              <div className="space-y-2">
                {overdueTasks.map((task) => (
                  <TaskItem key={task.id} task={task} />
                ))}
              </div>
            </div>
          )}

          {todayTasks.length > 0 && (
            <div>
              {overdueTasks.length > 0 && (
                <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                  Today
                </div>
              )}
              <div className="space-y-2">
                {todayTasks.map((task) => (
                  <TaskItem key={task.id} task={task} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function TaskItem({ task }: { task: Task }) {
  const priority = task.priority as keyof typeof PRIORITY_CONFIG
  const config = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG[0]
  const dueText = formatDue(task.due)
  const overdue = isOverdue(task.due)

  return (
    <div className={`flex items-start gap-3 p-3 rounded-lg border ${config.bg} ${config.border}`}>
      <div className="mt-0.5 w-4 h-4 rounded-full border-2 border-gray-600 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-sm text-gray-100 leading-snug">{task.title}</div>
        {task.description && (
          <div className="text-xs text-gray-500 mt-0.5 truncate">{task.description}</div>
        )}
        <div className="flex items-center gap-2 mt-1">
          {config.label && (
            <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
          )}
          {dueText && (
            <span className={`text-xs ${overdue ? 'text-red-400' : 'text-gray-500'}`}>
              {dueText}
            </span>
          )}
          {task.labels && task.labels.length > 0 && (
            <div className="flex gap-1">
              {task.labels.slice(0, 2).map((label) => (
                <span key={label} className="text-xs text-gray-600 bg-gray-800 px-1.5 py-0.5 rounded">
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

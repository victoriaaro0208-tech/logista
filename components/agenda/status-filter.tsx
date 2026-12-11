import { cn } from '@/lib/utils'
import { ENTRY_STATUSES, ENTRY_STATUS_LABELS, type AgendaEntry, type EntryStatus } from '@/lib/agenda/types'

export type StatusFilterValue = 'todas' | EntryStatus

type StatusFilterProps = {
  value: StatusFilterValue
  onChange: (value: StatusFilterValue) => void
  entries: AgendaEntry[]
}

export function StatusFilter({ value, onChange, entries }: StatusFilterProps) {
  const options: { value: StatusFilterValue; label: string; count: number }[] = [
    { value: 'todas', label: 'Todas', count: entries.length },
    ...ENTRY_STATUSES.map((status) => ({
      value: status,
      label: ENTRY_STATUS_LABELS[status],
      count: entries.filter((entry) => entry.status === status).length,
    })),
  ]

  return (
    <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
      {options.map((option) => {
        const isActive = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
              isActive
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:bg-muted',
            )}
          >
            {option.label}
            <span className={cn('text-xs tabular-nums', isActive ? 'opacity-80' : 'text-muted-foreground')}>
              {option.count}
            </span>
          </button>
        )
      })}
    </div>
  )
}

import { Briefcase, MapPin, Trash2, Truck, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  ENTRY_STATUSES,
  ENTRY_STATUS_LABELS,
  ENTRY_TYPE_LABELS,
  isEntryStatus,
  type AgendaEntry,
  type EntryStatus,
} from '@/lib/agenda/types'

const STATUS_STYLES: Record<EntryStatus, string> = {
  programado: 'border-border bg-secondary text-secondary-foreground',
  en_ruta: 'border-accent bg-accent text-accent-foreground',
  completado: 'border-primary bg-primary text-primary-foreground',
  retrasado: 'border-destructive/30 bg-destructive/10 text-destructive',
}

type AgendaEntryCardProps = {
  entry: AgendaEntry
  onStatusChange: (id: string, status: EntryStatus) => void
  onDelete: (entry: AgendaEntry) => void
}

export function AgendaEntryCard({ entry, onStatusChange, onDelete }: AgendaEntryCardProps) {
  const statusSelectId = `estado-${entry.id}`

  return (
    <article className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-start sm:gap-6">
      <div className="flex flex-row items-baseline gap-3 sm:w-24 sm:flex-col sm:gap-1">
        <time dateTime={`${entry.date}T${entry.time}`} className="font-mono text-2xl font-semibold tabular-nums">
          {entry.time}
        </time>
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {ENTRY_TYPE_LABELS[entry.type]}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm text-muted-foreground">{entry.reference}</span>
          <h3 className="text-base font-semibold">{entry.client}</h3>
          <span className={cn('rounded-full border px-2 py-0.5 text-xs font-medium', STATUS_STYLES[entry.status])}>
            {ENTRY_STATUS_LABELS[entry.status]}
          </span>
        </div>

        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">
            {entry.origin} → {entry.destination}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <UserRound className="size-4 shrink-0" aria-hidden="true" />
            {entry.driver}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Truck className="size-4 shrink-0" aria-hidden="true" />
            {entry.vehicle}
          </span>
          {entry.vendor && (
            <span className="inline-flex items-center gap-1.5">
              <Briefcase className="size-4 shrink-0" aria-hidden="true" />
              {entry.vendor}
            </span>
          )}
        </div>

        {entry.notes && <p className="rounded-md bg-muted px-3 py-2 text-sm text-foreground">{entry.notes}</p>}
      </div>

      <div className="flex items-center gap-2 sm:flex-col sm:items-end">
        <label htmlFor={statusSelectId} className="sr-only">
          Cambiar estado de {entry.reference}
        </label>
        <select
          id={statusSelectId}
          value={entry.status}
          onChange={(event) => {
            const next = event.target.value
            if (isEntryStatus(next)) onStatusChange(entry.id, next)
          }}
          className="h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {ENTRY_STATUSES.map((status) => (
            <option key={status} value={status}>
              {ENTRY_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <Button variant="ghost" size="icon" aria-label={`Eliminar ${entry.reference}`} onClick={() => onDelete(entry)}>
          <Trash2 />
        </Button>
      </div>
    </article>
  )
}

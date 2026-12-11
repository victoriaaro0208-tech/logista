import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDayLabel, shiftDate } from '@/lib/agenda/dates'

type AgendaHeaderProps = {
  selectedDate: string
  onDateChange: (date: string) => void
  onToday: () => void
}

export function AgendaHeader({ selectedDate, onDateChange, onToday }: AgendaHeaderProps) {
  return (
    <header className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Logística · Agenda operativa</p>
        <h1 className="text-balance text-3xl font-semibold tracking-tight">{formatDayLabel(selectedDate)}</h1>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Día anterior" onClick={() => onDateChange(shiftDate(selectedDate, -1))}>
          <ChevronLeft />
        </Button>
        <label className="sr-only" htmlFor="agenda-fecha">
          Seleccionar fecha
        </label>
        <input
          id="agenda-fecha"
          type="date"
          value={selectedDate}
          onChange={(event) => {
            if (event.target.value) onDateChange(event.target.value)
          }}
          className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <Button variant="outline" size="icon" aria-label="Día siguiente" onClick={() => onDateChange(shiftDate(selectedDate, 1))}>
          <ChevronRight />
        </Button>
        <Button variant="secondary" onClick={onToday}>
          Hoy
        </Button>
      </div>
    </header>
  )
}

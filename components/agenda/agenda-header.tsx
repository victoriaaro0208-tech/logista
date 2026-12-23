import { CalendarDays, ChevronLeft, ChevronRight, Fuel, Route } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDayLabel, shiftDate } from '@/lib/agenda/dates'
import { cn } from '@/lib/utils'

export type AppTab = 'agenda' | 'rutas' | 'gasoil'

type AgendaHeaderProps = {
  activeTab: AppTab
  onTabChange: (tab: AppTab) => void
  selectedDate: string
  onDateChange: (date: string) => void
  onToday: () => void
  criticalFuelCount?: number
}

const TAB_CONFIG: Record<
  AppTab,
  { label: string; eyebrow: string; title: (selectedDate: string) => string }
> = {
  agenda: {
    label: 'Agenda Operativa',
    eyebrow: 'Logística · Agenda operativa',
    title: (selectedDate) => formatDayLabel(selectedDate),
  },
  rutas: {
    label: 'Optimizador de Rutas',
    eyebrow: 'Logística · Despacho multi-parada',
    title: () => 'Optimizador de Rutas',
  },
  gasoil: {
    label: 'Control de Gasoil',
    eyebrow: 'Logística · Flota y combustible',
    title: () => 'Control y Predicción de Gasoil',
  },
}

export function AgendaHeader({
  activeTab,
  onTabChange,
  selectedDate,
  onDateChange,
  onToday,
  criticalFuelCount = 0,
}: AgendaHeaderProps) {
  const current = TAB_CONFIG[activeTab]

  return (
    <header className="flex flex-col gap-5 border-b pb-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            {current.eyebrow}
          </p>
          <h1 className="text-balance text-3xl font-semibold tracking-tight">
            {current.title(selectedDate)}
          </h1>
        </div>

        {activeTab === 'agenda' && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Día anterior"
              onClick={() => onDateChange(shiftDate(selectedDate, -1))}
            >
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
            <Button
              variant="outline"
              size="icon"
              aria-label="Día siguiente"
              onClick={() => onDateChange(shiftDate(selectedDate, 1))}
            >
              <ChevronRight />
            </Button>
            <Button variant="secondary" onClick={onToday}>
              Hoy
            </Button>
          </div>
        )}
      </div>

      <nav aria-label="Módulos de logística" className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'agenda', label: TAB_CONFIG.agenda.label, icon: CalendarDays },
            { id: 'rutas', label: TAB_CONFIG.rutas.label, icon: Route },
            { id: 'gasoil', label: TAB_CONFIG.gasoil.label, icon: Fuel },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                isActive
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:bg-muted',
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
              {id === 'gasoil' && criticalFuelCount > 0 && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.2 text-[11px] font-semibold tabular-nums',
                    isActive
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-destructive/15 text-destructive',
                  )}
                >
                  {criticalFuelCount}
                </span>
              )}
            </button>
          )
        })}
      </nav>
    </header>
  )
}

'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { AgendaEntryCard } from '@/components/agenda/agenda-entry-card'
import { AgendaHeader, type AppTab } from '@/components/agenda/agenda-header'
import { NewEntryForm } from '@/components/agenda/new-entry-form'
import { StatusFilter, type StatusFilterValue } from '@/components/agenda/status-filter'
import { GasoilControl } from '@/components/gasoil/gasoil-control'
import { RouteOptimizer } from '@/components/routes/route-optimizer'
import { AGENDA_ENDPOINT, createEntry, deleteEntry, fetchEntries, updateEntryStatus } from '@/lib/agenda/client'
import { todayISO } from '@/lib/agenda/dates'
import type { AgendaEntry, EntryStatus } from '@/lib/agenda/types'
import { useFleetStore } from '@/lib/fleet/store'
import { calcularResumenVehiculo } from '@/lib/gasoilAlgorithm'

type AgendaAppProps = {
  initialDate: string
}

export function AgendaApp({ initialDate }: AgendaAppProps) {
  const [activeTab, setActiveTab] = useState<AppTab>('agenda')
  const [selectedDate, setSelectedDate] = useState(initialDate)
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('todas')
  const [actionError, setActionError] = useState<string | null>(null)
  const { data: entries, error, isLoading, mutate } = useSWR<AgendaEntry[]>(AGENDA_ENDPOINT, fetchEntries)

  const fleet = useFleetStore()

  const criticalFuelCount = useMemo(
    () =>
      fleet.vehicles.filter((vehicle) => calcularResumenVehiculo(vehicle).estado === 'critico').length,
    [fleet.vehicles],
  )

  const dayEntries = useMemo(
    () => (entries ?? []).filter((entry) => entry.date === selectedDate),
    [entries, selectedDate],
  )
  const visibleEntries =
    statusFilter === 'todas' ? dayEntries : dayEntries.filter((entry) => entry.status === statusFilter)

  async function runAction(action: () => Promise<void>): Promise<boolean> {
    setActionError(null)
    try {
      await action()
      await mutate()
      return true
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Ocurrió un error inesperado')
      return false
    }
  }

  function handleCreate(fields: Record<string, string | number | undefined>) {
    return runAction(() => createEntry(fields))
  }

  function handleStatusChange(id: string, status: EntryStatus) {
    void runAction(() => updateEntryStatus(id, status))
  }

  async function handleMarkEntriesStatus(entryIds: string[], status: EntryStatus) {
    if (entryIds.length === 0) return
    await runAction(async () => {
      await Promise.all(entryIds.map((id) => updateEntryStatus(id, status)))
    })
  }

  function handleDelete(entry: AgendaEntry) {
    if (!window.confirm(`¿Eliminar el servicio ${entry.reference} de ${entry.client}?`)) return
    void runAction(() => deleteEntry(entry.id))
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:py-10">
      <AgendaHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        onToday={() => setSelectedDate(todayISO())}
        criticalFuelCount={criticalFuelCount}
      />

      {actionError && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {actionError}
        </p>
      )}

      {activeTab === 'agenda' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-labelledby="agenda-servicios" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-3">
              <h2 id="agenda-servicios" className="text-lg font-semibold">
                Servicios del día
              </h2>
              <StatusFilter value={statusFilter} onChange={setStatusFilter} entries={dayEntries} />
            </div>

            {error ? (
              <p role="alert" className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
                No se pudo cargar la agenda. Recarga la página para intentarlo de nuevo.
              </p>
            ) : isLoading ? (
              <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Cargando agenda…</p>
            ) : visibleEntries.length === 0 ? (
              <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                {statusFilter === 'todas'
                  ? 'No hay servicios programados para este día.'
                  : 'No hay servicios con este estado en el día seleccionado.'}
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {visibleEntries.map((entry) => (
                  <li key={entry.id}>
                    <AgendaEntryCard entry={entry} onStatusChange={handleStatusChange} onDelete={handleDelete} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <NewEntryForm
              date={selectedDate}
              vehicleOptions={fleet.vehicles.map((v) => v.nombre)}
              onCreate={handleCreate}
            />
          </aside>
        </div>
      )}

      {activeTab === 'rutas' && (
        <RouteOptimizer
          selectedDate={selectedDate}
          entries={entries ?? []}
          vehicles={fleet.vehicles}
          onRegisterRouteConsumption={fleet.registerRouteConsumption}
          onMarkEntriesStatus={handleMarkEntriesStatus}
        />
      )}

      {activeTab === 'gasoil' && (
        <GasoilControl
          vehicles={fleet.vehicles}
          events={fleet.events}
          onRegisterRefuel={fleet.registerRefuel}
          onUpsertVehicle={fleet.upsertVehicle}
          onDeleteVehicle={fleet.deleteVehicle}
        />
      )}
    </div>
  )
}

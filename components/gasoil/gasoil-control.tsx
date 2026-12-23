'use client'

import { useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Droplets,
  Fuel,
  Gauge,
  Pencil,
  Plus,
  Route,
  Trash2,
  Truck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { todayISO } from '@/lib/agenda/dates'
import type { FuelEvent, RefuelInput, UpsertVehicleInput } from '@/lib/fleet/store'
import {
  calcularResumenVehiculo,
  type EstadoCombustible,
  type VehiculoGasoil,
} from '@/lib/gasoilAlgorithm'
import { cn } from '@/lib/utils'

const fieldClassName =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

const STATUS_BADGE_STYLES: Record<EstadoCombustible, string> = {
  optimo: 'border-primary bg-primary text-primary-foreground',
  pronto: 'border-accent bg-accent text-accent-foreground',
  critico: 'border-destructive/30 bg-destructive/10 text-destructive',
}

const PROGRESS_BAR_STYLES: Record<EstadoCombustible, string> = {
  optimo: 'bg-primary',
  pronto: 'bg-accent',
  critico: 'bg-destructive',
}

type GasoilControlProps = {
  vehicles: VehiculoGasoil[]
  events: FuelEvent[]
  onRegisterRefuel: (input: RefuelInput) => void
  onUpsertVehicle: (input: UpsertVehicleInput) => void
  onDeleteVehicle: (id: string) => void
}

type SidePanelMode = 'recarga' | 'vehiculo'

export function GasoilControl({
  vehicles,
  events,
  onRegisterRefuel,
  onUpsertVehicle,
  onDeleteVehicle,
}: GasoilControlProps) {
  const [panelMode, setPanelMode] = useState<SidePanelMode>('recarga')
  const [historyFilterVehicleId, setHistoryFilterVehicleId] = useState<string>('todos')
  const [feedback, setFeedback] = useState<string | null>(null)

  // Estado formulario de recarga
  const refuelLitersInputRef = useRef<HTMLInputElement | null>(null)
  const [refuelVehicleId, setRefuelVehicleId] = useState(vehicles[0]?.id ?? '')
  const [refuelDate, setRefuelDate] = useState(todayISO())
  const [refuelLiters, setRefuelLiters] = useState('')
  const [refuelOdometer, setRefuelOdometer] = useState(
    vehicles[0] ? String(vehicles[0].odometroActualKm) : '',
  )
  const [refuelNotes, setRefuelNotes] = useState('')

  // Estado formulario de vehículo (nuevo o edición)
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null)
  const [vehNombre, setVehNombre] = useState('')
  const [vehPlaca, setVehPlaca] = useState('')
  const [vehCapacidad, setVehCapacidad] = useState('150')
  const [vehRendimiento, setVehRendimiento] = useState('6.0')
  const [vehKmDiarios, setVehKmDiarios] = useState('100')
  const [vehOdometro, setVehOdometro] = useState('50000')

  const vehiclesWithSummary = useMemo(
    () =>
      vehicles.map((vehicle) => ({
        vehicle,
        summary: calcularResumenVehiculo(vehicle),
      })),
    [vehicles],
  )

  const fleetStats = useMemo(() => {
    let criticos = 0
    let pronto = 0
    let litrosParaLlenarTotal = 0
    for (const item of vehiclesWithSummary) {
      if (item.summary.estado === 'critico') criticos++
      if (item.summary.estado === 'pronto') pronto++
      litrosParaLlenarTotal += item.summary.litrosParaLlenar
    }
    return {
      total: vehiclesWithSummary.length,
      criticos,
      pronto,
      litrosParaLlenarTotal: Number(litrosParaLlenarTotal.toFixed(1)),
    }
  }, [vehiclesWithSummary])

  const filteredEvents = useMemo(() => {
    if (historyFilterVehicleId === 'todos') return events
    return events.filter((ev) => ev.vehicleId === historyFilterVehicleId)
  }, [events, historyFilterVehicleId])

  function selectVehicleForRefuel(vehicle: VehiculoGasoil, suggestedLiters: number) {
    setPanelMode('recarga')
    setRefuelVehicleId(vehicle.id)
    setRefuelLiters(suggestedLiters > 0 ? String(suggestedLiters) : '')
    setRefuelOdometer(String(vehicle.odometroActualKm))
    setRefuelDate(todayISO())
    setFeedback(null)
    requestAnimationFrame(() => {
      refuelLitersInputRef.current?.focus()
      refuelLitersInputRef.current?.select()
    })
  }

  function startEditVehicle(vehicle: VehiculoGasoil) {
    setPanelMode('vehiculo')
    setEditingVehicleId(vehicle.id)
    setVehNombre(vehicle.nombre)
    setVehPlaca(vehicle.placa)
    setVehCapacidad(String(vehicle.capacidadTanqueLitros))
    setVehRendimiento(String(vehicle.rendimientoKmPorLitro))
    setVehKmDiarios(String(vehicle.promedioKmDiarios))
    setVehOdometro(String(vehicle.odometroActualKm))
    setFeedback(null)
  }

  function resetVehicleForm() {
    setEditingVehicleId(null)
    setVehNombre('')
    setVehPlaca('')
    setVehCapacidad('150')
    setVehRendimiento('6.0')
    setVehKmDiarios('100')
    setVehOdometro('50000')
  }

  function handleRefuelSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const liters = Number.parseFloat(refuelLiters)
    const odometer = Number.parseFloat(refuelOdometer)
    if (!refuelVehicleId || !Number.isFinite(liters) || liters <= 0) return

    const target = vehicles.find((v) => v.id === refuelVehicleId)
    onRegisterRefuel({
      vehicleId: refuelVehicleId,
      date: refuelDate,
      litersLoaded: liters,
      odometerKm: Number.isFinite(odometer) ? odometer : target?.odometroActualKm ?? 0,
      notes: refuelNotes,
    })

    setRefuelLiters('')
    setRefuelNotes('')
    setFeedback(`Recarga de ${liters} L registrada para ${target?.nombre ?? 'el vehículo'}.`)
  }

  function handleVehicleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const capacidad = Number.parseFloat(vehCapacidad)
    const rendimiento = Number.parseFloat(vehRendimiento)
    const kmDiarios = Number.parseFloat(vehKmDiarios)
    const odometro = Number.parseFloat(vehOdometro)

    if (
      !vehNombre.trim() ||
      !Number.isFinite(capacidad) ||
      capacidad <= 0 ||
      !Number.isFinite(rendimiento) ||
      rendimiento <= 0 ||
      !Number.isFinite(kmDiarios) ||
      kmDiarios <= 0
    ) {
      return
    }

    onUpsertVehicle({
      id: editingVehicleId ?? undefined,
      nombre: vehNombre,
      placa: vehPlaca,
      capacidadTanqueLitros: capacidad,
      rendimientoKmPorLitro: rendimiento,
      promedioKmDiarios: kmDiarios,
      odometroActualKm: Number.isFinite(odometro) ? odometro : 0,
    })

    setFeedback(
      editingVehicleId
        ? `Vehículo "${vehNombre.trim()}" actualizado correctamente.`
        : `Vehículo "${vehNombre.trim()}" agregado a la flota.`,
    )
    resetVehicleForm()
  }

  function handleDeleteVehicle(vehicle: VehiculoGasoil) {
    if (!window.confirm(`¿Eliminar "${vehicle.nombre}" del control de gasoil?`)) return
    onDeleteVehicle(vehicle.id)
    if (editingVehicleId === vehicle.id) resetVehicleForm()
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Indicadores resumidos de la flota */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Flota activa</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{fleetStats.total}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Crítico (&lt;20%)</p>
          <p
            className={cn(
              'mt-1 font-mono text-2xl font-semibold tabular-nums',
              fleetStats.criticos > 0 ? 'text-destructive' : 'text-foreground',
            )}
          >
            {fleetStats.criticos}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Pronto a surtir</p>
          <p
            className={cn(
              'mt-1 font-mono text-2xl font-semibold tabular-nums',
              fleetStats.pronto > 0 ? 'text-amber-600' : 'text-foreground',
            )}
          >
            {fleetStats.pronto}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Para llenar flota</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {fleetStats.litrosParaLlenarTotal} L
          </p>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-foreground"
        >
          <CheckCircle2 className="size-4 shrink-0 text-primary" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Columna principal: Tarjetas de vehículos + Historial */}
        <section className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Estado de combustible por vehículo</h2>

            <ul className="flex flex-col gap-3">
              {vehiclesWithSummary.map(({ vehicle, summary }) => (
                <li
                  key={vehicle.id}
                  className="flex flex-col gap-4 rounded-xl border bg-card p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Truck className="size-4 text-muted-foreground" aria-hidden="true" />
                        <h3 className="text-base font-semibold">{vehicle.nombre}</h3>
                        <span
                          className={cn(
                            'rounded-full border px-2.5 py-0.5 text-xs font-medium',
                            STATUS_BADGE_STYLES[summary.estado],
                          )}
                        >
                          {summary.etiquetaEstado}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Placa: {vehicle.placa || 'N/A'} · Tanque {vehicle.capacidadTanqueLitros} L · Rendimiento{' '}
                        {vehicle.rendimientoKmPorLitro} km/L · Uso promedio {vehicle.promedioKmDiarios} km/día
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => selectVehicleForRefuel(vehicle, summary.litrosParaLlenar)}
                      >
                        <Fuel data-icon="inline-start" />
                        Surtir
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Editar ${vehicle.nombre}`}
                        onClick={() => startEditVehicle(vehicle)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Eliminar ${vehicle.nombre}`}
                        onClick={() => handleDeleteVehicle(vehicle)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>

                  {/* Barra visual de nivel de combustible */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-medium">
                        Nivel estimado:{' '}
                        <strong className="font-mono tabular-nums">
                          {summary.litrosActuales} L
                        </strong>{' '}
                        <span className="text-muted-foreground">
                          / {vehicle.capacidadTanqueLitros} L
                        </span>
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums">
                        {summary.porcentajeTanque}%
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
                      role="progressbar"
                      aria-valuenow={Math.round(summary.porcentajeTanque)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Nivel de gasoil de ${vehicle.nombre}`}
                    >
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          PROGRESS_BAR_STYLES[summary.estado],
                        )}
                        style={{ width: `${Math.max(2, summary.porcentajeTanque)}%` }}
                      />
                    </div>
                  </div>

                  {/* Métricas predictivas */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border bg-background p-2.5">
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <CalendarClock className="size-3.5" />
                        Última recarga
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                        {vehicle.fechaUltimaRecarga}
                      </p>
                    </div>

                    <div className="rounded-lg border bg-background p-2.5">
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Gauge className="size-3.5" />
                        Km desde recarga
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                        {vehicle.kmDesdeUltimaRecarga} km
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Odóm: {vehicle.odometroActualKm.toLocaleString('es-VE')} km
                      </p>
                    </div>

                    <div className="rounded-lg border bg-background p-2.5">
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Droplets className="size-3.5" />
                        Litros para llenar
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                        {summary.litrosParaLlenar} L
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Consumido: {summary.litrosConsumidos} L
                      </p>
                    </div>

                    <div className="rounded-lg border bg-background p-2.5">
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <AlertTriangle className="size-3.5" />
                        Días restantes
                      </p>
                      <p
                        className={cn(
                          'mt-0.5 font-mono text-sm font-semibold tabular-nums',
                          summary.estado === 'critico' && 'text-destructive',
                        )}
                      >
                        {summary.diasRestantes} {summary.diasRestantes === 1 ? 'día' : 'días'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Autonomía: {summary.autonomiaRestanteKm} km
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Historial reciente de recargas y consumos */}
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold">Historial reciente de recargas y consumos</h3>
              <select
                aria-label="Filtrar historial por vehículo"
                value={historyFilterVehicleId}
                onChange={(e) => setHistoryFilterVehicleId(e.target.value)}
                className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="todos">Todos los vehículos</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nombre}
                  </option>
                ))}
              </select>
            </div>

            {filteredEvents.length === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No hay movimientos registrados para este vehículo.
              </p>
            ) : (
              <ul className="divide-y">
                {filteredEvents.slice(0, 12).map((ev) => (
                  <li key={ev.id} className="flex flex-col gap-1 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className={cn(
                          'mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border',
                          ev.type === 'recarga'
                            ? 'border-primary/20 bg-primary/10 text-primary'
                            : 'border-border bg-secondary text-secondary-foreground',
                        )}
                      >
                        {ev.type === 'recarga' ? <Fuel className="size-3.5" /> : <Route className="size-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium">{ev.vehicleName}</span>
                          <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">
                            {ev.type === 'recarga' ? 'Recarga' : 'Consumo de ruta'}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">{ev.date}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{ev.notes}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-baseline gap-3 pl-9 font-mono text-sm tabular-nums sm:pl-0">
                      <span className={cn('font-semibold', ev.type === 'recarga' ? 'text-primary' : 'text-foreground')}>
                        {ev.type === 'recarga' ? `+${ev.liters} L` : `-${ev.liters} L`}
                      </span>
                      {ev.km > 0 && <span className="text-xs text-muted-foreground">{ev.km} km</span>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Panel lateral derecho: Registrar recarga / Agregar o editar vehículo */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="flex flex-col gap-4 rounded-xl border bg-card p-5">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => setPanelMode('recarga')}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  panelMode === 'recarga'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Registrar recarga
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanelMode('vehiculo')
                  if (!editingVehicleId) resetVehicleForm()
                }}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  panelMode === 'vehiculo'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {editingVehicleId ? 'Editar vehículo' : 'Nuevo vehículo'}
              </button>
            </div>

            {panelMode === 'recarga' ? (
              <form onSubmit={handleRefuelSubmit} className="flex flex-col gap-3.5">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-base font-semibold">Nueva recarga de gasoil</h2>
                  <p className="text-xs text-muted-foreground">
                    Actualiza el nivel del tanque y reinicia el conteo de kilómetros desde recarga.
                  </p>
                </div>

                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Vehículo
                  <select
                    required
                    value={refuelVehicleId}
                    onChange={(e) => {
                      const nextId = e.target.value
                      setRefuelVehicleId(nextId)
                      const found = vehicles.find((v) => v.id === nextId)
                      if (found) setRefuelOdometer(String(found.odometroActualKm))
                    }}
                    className={fieldClassName}
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nombre}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Fecha
                    <input
                      type="date"
                      required
                      value={refuelDate}
                      onChange={(e) => setRefuelDate(e.target.value)}
                      className={fieldClassName}
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Litros cargados
                    <input
                      ref={refuelLitersInputRef}
                      type="number"
                      step="0.1"
                      min="1"
                      required
                      value={refuelLiters}
                      onChange={(e) => setRefuelLiters(e.target.value)}
                      placeholder="120"
                      className={fieldClassName}
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Odómetro actual (km)
                  <input
                    type="number"
                    min="0"
                    required
                    value={refuelOdometer}
                    onChange={(e) => setRefuelOdometer(e.target.value)}
                    placeholder="148500"
                    className={fieldClassName}
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Notas <span className="font-normal text-muted-foreground">(opcional)</span>
                  <textarea
                    rows={2}
                    value={refuelNotes}
                    onChange={(e) => setRefuelNotes(e.target.value)}
                    placeholder="Estación de servicio, factura o comentario…"
                    className={fieldClassName}
                  />
                </label>

                <Button type="submit" className="h-9 w-full">
                  <Fuel data-icon="inline-start" />
                  Guardar recarga
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVehicleSubmit} className="flex flex-col gap-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold">
                      {editingVehicleId ? 'Editar vehículo' : 'Agregar vehículo'}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Configura tanque y rendimiento para el cálculo predictivo.
                    </p>
                  </div>
                  {editingVehicleId && (
                    <Button type="button" variant="ghost" size="sm" onClick={resetVehicleForm}>
                      Cancelar
                    </Button>
                  )}
                </div>

                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Nombre / Identificador
                  <input
                    type="text"
                    required
                    value={vehNombre}
                    onChange={(e) => setVehNombre(e.target.value)}
                    placeholder="Camión 15 · AF 321 KL"
                    className={fieldClassName}
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Placa
                  <input
                    type="text"
                    value={vehPlaca}
                    onChange={(e) => setVehPlaca(e.target.value)}
                    placeholder="AF 321 KL"
                    className={fieldClassName}
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Tanque (L)
                    <input
                      type="number"
                      step="1"
                      min="10"
                      required
                      value={vehCapacidad}
                      onChange={(e) => setVehCapacidad(e.target.value)}
                      className={fieldClassName}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Rendimiento (km/L)
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      required
                      value={vehRendimiento}
                      onChange={(e) => setVehRendimiento(e.target.value)}
                      className={fieldClassName}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Km diarios prom.
                    <input
                      type="number"
                      step="1"
                      min="5"
                      required
                      value={vehKmDiarios}
                      onChange={(e) => setVehKmDiarios(e.target.value)}
                      className={fieldClassName}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    Odómetro (km)
                    <input
                      type="number"
                      step="1"
                      min="0"
                      required
                      value={vehOdometro}
                      onChange={(e) => setVehOdometro(e.target.value)}
                      className={fieldClassName}
                    />
                  </label>
                </div>

                <Button type="submit" className="h-9 w-full">
                  <Plus data-icon="inline-start" />
                  {editingVehicleId ? 'Guardar cambios' : 'Agregar a la flota'}
                </Button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

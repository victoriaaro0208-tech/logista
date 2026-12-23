'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Crosshair,
  ExternalLink,
  MapPin,
  Navigation,
  Plus,
  Route,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AgendaEntry, EntryStatus } from '@/lib/agenda/types'
import type { RouteConsumptionInput } from '@/lib/fleet/store'
import type { ResumenGasoilVehiculo, VehiculoGasoil } from '@/lib/gasoilAlgorithm'
import {
  CARABOBO_CENTER,
  CARABOBO_LOCATION_PRESETS,
  DEPOT_PRESETS,
  geocodeAddressCarabobo,
  type Coordinates,
  type NominatimResult,
} from '@/lib/locations'
import {
  buildGoogleMapsDirectionsUrl,
  fetchDrivingRoutePreview,
  optimizeMultiStopRoute,
  type LiveRoutePreview,
  type OptimizedRouteResult,
  type RoutePriority,
  type RouteStop,
} from '@/lib/routeOptimizer'
import { cn } from '@/lib/utils'

const RouteMap = dynamic(() => import('./route-map').then((mod) => mod.RouteMap), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center rounded-xl border bg-card text-sm text-muted-foreground sm:h-[460px]">
      Cargando mapa interactivo de Carabobo…
    </div>
  ),
})

const fieldClassName =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

type RouteOptimizerProps = {
  selectedDate: string
  entries: AgendaEntry[]
  vehicles: VehiculoGasoil[]
  onRegisterRouteConsumption: (
    input: RouteConsumptionInput,
  ) => { consumedLiters: number; summary: ResumenGasoilVehiculo; vehicleName: string } | null
  onMarkEntriesStatus: (entryIds: string[], status: EntryStatus) => Promise<void>
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h} h ${m} min` : `${h} h`
}

function inferCoordinatesForEntry(entry: AgendaEntry): Coordinates {
  if (typeof entry.destLat === 'number' && typeof entry.destLng === 'number') {
    return { lat: entry.destLat, lng: entry.destLng }
  }
  const destLower = entry.destination.toLowerCase()
  const matchedPreset = CARABOBO_LOCATION_PRESETS.find(
    (preset) =>
      destLower.includes(preset.municipality.toLowerCase()) ||
      destLower.includes(preset.label.split('·')[1]?.trim().toLowerCase() ?? '___'),
  )
  return matchedPreset?.coordinates ?? CARABOBO_CENTER
}

export function RouteOptimizer({
  selectedDate,
  entries,
  vehicles,
  onRegisterRouteConsumption,
  onMarkEntriesStatus,
}: RouteOptimizerProps) {
  const [routeDate, setRouteDate] = useState(selectedDate)
  const [driver, setDriver] = useState('Carlos Méndez')
  const [selectedVehicleId, setSelectedVehicleId] = useState(vehicles[0]?.id ?? '')
  const [depotId, setDepotId] = useState(DEPOT_PRESETS[0].id)
  const [vendorFilter, setVendorFilter] = useState<string>('todos')

  const [stops, setStops] = useState<RouteStop[]>([])
  const [liveRoute, setLiveRoute] = useState<LiveRoutePreview | null>(null)
  const [isLoadingRoute, setIsLoadingRoute] = useState(false)
  const [optimizedResult, setOptimizedResult] = useState<OptimizedRouteResult | null>(null)
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [isCompleting, setIsCompleting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const optimizedSignatureRef = useRef<string | null>(null)

  // Estado del formulario de parada manual
  const [showManualForm, setShowManualForm] = useState(false)
  const [showAdvancedCoords, setShowAdvancedCoords] = useState(false)
  const [manualClient, setManualClient] = useState('')
  const [manualVendor, setManualVendor] = useState('María Rodríguez')
  const [manualAddress, setManualAddress] = useState('')
  const [manualPriority, setManualPriority] = useState<RoutePriority>('normal')
  const [manualLat, setManualLat] = useState('')
  const [manualLng, setManualLng] = useState('')
  const [pickMode, setPickMode] = useState(false)
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoResults, setGeoResults] = useState<NominatimResult[]>([])
  const [geoError, setGeoError] = useState<string | null>(null)

  useEffect(() => {
    setRouteDate(selectedDate)
  }, [selectedDate])

  useEffect(() => {
    if (!selectedVehicleId && vehicles.length > 0) {
      setSelectedVehicleId(vehicles[0].id)
    }
  }, [vehicles, selectedVehicleId])

  const selectedDepot = useMemo(
    () => DEPOT_PRESETS.find((d) => d.id === depotId) ?? DEPOT_PRESETS[0],
    [depotId],
  )

  const routeSignature = useMemo(
    () =>
      `${selectedDepot.id}|${stops.map((s) => `${s.id}:${s.coordinates.lat},${s.coordinates.lng}`).join(';')}`,
    [selectedDepot.id, stops],
  )

  useEffect(() => {
    if (stops.length === 0) {
      setLiveRoute(null)
      setIsLoadingRoute(false)
      return
    }

    // Si la ruta actual ya coincide exactamente con el resultado recién optimizado, no duplicar petición.
    if (optimizedSignatureRef.current === routeSignature) {
      return
    }

    const controller = new AbortController()
    setIsLoadingRoute(true)

    const timer = setTimeout(() => {
      void fetchDrivingRoutePreview(selectedDepot.coordinates, stops, controller.signal)
        .then((preview) => {
          if (!controller.signal.aborted) {
            setLiveRoute(preview)
            setIsLoadingRoute(false)
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setIsLoadingRoute(false)
          }
        })
    }, 150)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [routeSignature, selectedDepot.coordinates, stops])

  const pendingAgendaEntries = useMemo(() => {
    return entries.filter(
      (entry) => entry.date === routeDate && entry.status !== 'completado',
    )
  }, [entries, routeDate])

  const vendors = useMemo(() => {
    const unique = new Set<string>()
    for (const entry of pendingAgendaEntries) {
      unique.add(entry.vendor?.trim() || 'Sin vendedor')
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [pendingAgendaEntries])

  const filteredAgendaEntries = useMemo(() => {
    if (vendorFilter === 'todos') return pendingAgendaEntries
    return pendingAgendaEntries.filter(
      (entry) => (entry.vendor?.trim() || 'Sin vendedor') === vendorFilter,
    )
  }, [pendingAgendaEntries, vendorFilter])

  const selectedEntryIds = useMemo(
    () => new Set(stops.map((s) => s.agendaEntryId).filter(Boolean) as string[]),
    [stops],
  )

  const pendingMapPins = useMemo(
    () =>
      pendingAgendaEntries
        .filter((entry) => !selectedEntryIds.has(entry.id))
        .map((entry) => ({
          id: entry.id,
          reference: entry.reference,
          client: entry.client,
          vendor: entry.vendor?.trim() || 'Sin vendedor',
          address: entry.destination,
          coordinates: inferCoordinatesForEntry(entry),
        })),
    [pendingAgendaEntries, selectedEntryIds],
  )

  function invalidateOptimization() {
    optimizedSignatureRef.current = null
    setOptimizedResult(null)
    setFeedback(null)
  }

  function toggleAgendaEntry(entry: AgendaEntry) {
    invalidateOptimization()
    if (selectedEntryIds.has(entry.id)) {
      setStops((prev) => prev.filter((s) => s.agendaEntryId !== entry.id))
      return
    }
    const coords = inferCoordinatesForEntry(entry)
    const newStop: RouteStop = {
      id: `stop-${entry.id}`,
      agendaEntryId: entry.id,
      reference: entry.reference,
      client: entry.client,
      vendor: entry.vendor?.trim() || 'Sin vendedor',
      address: entry.destination,
      coordinates: coords,
      priority: entry.status === 'retrasado' ? 'alta' : 'normal',
    }
    setStops((prev) => [...prev, newStop])
  }

  function selectAllFiltered() {
    invalidateOptimization()
    const existingIds = new Set(stops.map((s) => s.agendaEntryId).filter(Boolean))
    const toAdd: RouteStop[] = filteredAgendaEntries
      .filter((entry) => !existingIds.has(entry.id))
      .map((entry) => ({
        id: `stop-${entry.id}`,
        agendaEntryId: entry.id,
        reference: entry.reference,
        client: entry.client,
        vendor: entry.vendor?.trim() || 'Sin vendedor',
        address: entry.destination,
        coordinates: inferCoordinatesForEntry(entry),
        priority: entry.status === 'retrasado' ? 'alta' : 'normal',
      }))
    if (toAdd.length > 0) {
      setStops((prev) => [...prev, ...toAdd])
    }
  }

  function clearStops() {
    invalidateOptimization()
    setStops([])
  }

  function updateStopPriority(stopId: string, priority: RoutePriority) {
    invalidateOptimization()
    setStops((prev) => prev.map((s) => (s.id === stopId ? { ...s, priority } : s)))
  }

  function removeStop(stopId: string) {
    invalidateOptimization()
    setStops((prev) => prev.filter((s) => s.id !== stopId))
  }

  function handlePresetSelect(presetId: string) {
    const preset = CARABOBO_LOCATION_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    setManualAddress(preset.address)
    setManualLat(String(preset.coordinates.lat))
    setManualLng(String(preset.coordinates.lng))
    setGeoResults([])
    setGeoError(null)
  }

  async function handleGeocodeSearch() {
    if (!manualAddress.trim()) return
    setGeoLoading(true)
    setGeoError(null)
    const results = await geocodeAddressCarabobo(manualAddress)
    setGeoLoading(false)
    setGeoResults(results)
    if (results.length === 0) {
      setGeoError('No se encontraron resultados en OpenStreetMap. Puedes elegir el punto en el mapa o usar una zona rápida.')
    } else if (results.length === 1) {
      setManualLat(results[0].coordinates.lat.toFixed(5))
      setManualLng(results[0].coordinates.lng.toFixed(5))
    }
  }

  function handleAddManualStop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const lat = Number.parseFloat(manualLat)
    const lng = Number.parseFloat(manualLng)
    if (!manualClient.trim() || !manualAddress.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      setGeoError('Completa cliente, dirección y coordenadas válidas (o elige un punto en el mapa).')
      return
    }

    invalidateOptimization()
    const newStop: RouteStop = {
      id: `manual-${Date.now()}`,
      client: manualClient.trim(),
      vendor: manualVendor.trim() || 'Sin vendedor',
      address: manualAddress.trim(),
      coordinates: { lat, lng },
      priority: manualPriority,
    }
    setStops((prev) => [...prev, newStop])
    setManualClient('')
    setManualAddress('')
    setManualLat('')
    setManualLng('')
    setManualPriority('normal')
    setGeoResults([])
    setGeoError(null)
    setPickMode(false)
  }

  async function handleOptimize() {
    if (stops.length === 0) return
    setIsOptimizing(true)
    setFeedback(null)
    setPickMode(false)

    const result = await optimizeMultiStopRoute(
      { label: selectedDepot.label, coordinates: selectedDepot.coordinates },
      stops,
    )
    const nextSignature = `${selectedDepot.id}|${result.orderedStops
      .map((s) => `${s.id}:${s.coordinates.lat},${s.coordinates.lng}`)
      .join(';')}`
    optimizedSignatureRef.current = nextSignature
    setOptimizedResult(result)
    setLiveRoute({
      distanceKm: result.totalDistanceKm,
      durationMin: result.estimatedDurationMin,
      geometry: result.geometry,
      source: result.source,
      warning: result.warning,
    })
    setStops(result.orderedStops)
    setIsOptimizing(false)
  }

  async function handleCompleteDispatch() {
    const activeStops = optimizedResult ? optimizedResult.orderedStops : stops
    const activeDistanceKm = optimizedResult?.totalDistanceKm ?? liveRoute?.distanceKm ?? 0
    if (activeStops.length === 0 || activeDistanceKm <= 0) return
    if (!selectedVehicleId) {
      setFeedback({ type: 'error', message: 'Selecciona un vehículo para registrar el consumo de gasoil.' })
      return
    }

    setIsCompleting(true)
    setFeedback(null)

    const vendorsSummary = Array.from(new Set(activeStops.map((s) => s.vendor))).join(', ')
    const consumption = onRegisterRouteConsumption({
      vehicleId: selectedVehicleId,
      date: routeDate,
      kmTraveled: activeDistanceKm,
      stopsCount: activeStops.length,
      driver,
      summary: `Despacho ${activeStops.length} paradas (${vendorsSummary}) · Conductor: ${driver}`,
    })

    const linkedAgendaIds = activeStops
      .map((s) => s.agendaEntryId)
      .filter((id): id is string => Boolean(id))

    if (linkedAgendaIds.length > 0) {
      await onMarkEntriesStatus(linkedAgendaIds, 'completado')
    }

    setIsCompleting(false)

    if (consumption) {
      setFeedback({
        type: 'success',
        message: `Despacho registrado en ${consumption.vehicleName}: se descontaron ${consumption.consumedLiters} L (${activeDistanceKm} km). Nivel estimado actual: ${consumption.summary.litrosActuales} L (${consumption.summary.porcentajeTanque}%).`,
      })
    } else {
      setFeedback({
        type: 'error',
        message: 'No se encontró el vehículo seleccionado en Control de Gasoil.',
      })
    }
  }

  const displayedStops = optimizedResult ? optimizedResult.orderedStops : stops
  const activeGeometry = optimizedResult?.geometry ?? liveRoute?.geometry ?? []
  const activeSource = optimizedResult?.source ?? liveRoute?.source ?? null
  const activeDistanceKm = optimizedResult?.totalDistanceKm ?? liveRoute?.distanceKm ?? null
  const activeDurationMin = optimizedResult?.estimatedDurationMin ?? liveRoute?.durationMin ?? null
  const activeWarning = optimizedResult?.warning ?? liveRoute?.warning
  const googleMapsUrl = buildGoogleMapsDirectionsUrl(selectedDepot.coordinates, displayedStops)

  const pickedCoords: Coordinates | null =
    Number.isFinite(Number.parseFloat(manualLat)) && Number.isFinite(Number.parseFloat(manualLng))
      ? { lat: Number.parseFloat(manualLat), lng: Number.parseFloat(manualLng) }
      : null

  return (
    <div className="flex flex-col gap-6">
      {/* Barra superior de configuración del despacho */}
      <section className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Fecha de despacho
          <input
            type="date"
            value={routeDate}
            onChange={(e) => {
              if (e.target.value) setRouteDate(e.target.value)
            }}
            className={fieldClassName}
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Conductor
          <input
            type="text"
            value={driver}
            onChange={(e) => setDriver(e.target.value)}
            placeholder="Carlos Méndez"
            className={fieldClassName}
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Vehículo asignado
          <select
            value={selectedVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            className={fieldClassName}
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nombre}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Punto de salida
          <select
            value={depotId}
            onChange={(e) => {
              setDepotId(e.target.value)
              invalidateOptimization()
            }}
            className={fieldClassName}
          >
            {DEPOT_PRESETS.map((depot) => (
              <option key={depot.id} value={depot.id}>
                {depot.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      {feedback && (
        <div
          role="status"
          className={cn(
            'flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm',
            feedback.type === 'success'
              ? 'border-primary/25 bg-primary/5 text-foreground'
              : 'border-destructive/30 bg-destructive/10 text-destructive',
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
          ) : (
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Columna principal: Mapa + Resumen y paradas ordenadas */}
        <section className="flex min-w-0 flex-col gap-4">
          <RouteMap
            origin={{ label: selectedDepot.label, coordinates: selectedDepot.coordinates }}
            stops={displayedStops}
            pendingPins={pendingMapPins}
            onTogglePendingPin={(entryId) => {
              const target = pendingAgendaEntries.find((e) => e.id === entryId)
              if (target) toggleAgendaEntry(target)
            }}
            geometry={activeGeometry}
            source={activeSource}
            isLoadingRoute={isLoadingRoute || isOptimizing}
            pickMode={pickMode}
            pickedCoordinates={pickedCoords}
            onPickCoordinates={(coords) => {
              setManualLat(String(coords.lat))
              setManualLng(String(coords.lng))
              setPickMode(false)
              setGeoError(null)
            }}
          />

          {/* Resumen de optimización */}
          <div className="flex flex-col gap-4 rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">Plan de ruta multi-parada</h2>
                  {activeSource && (
                    <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                      {activeSource === 'osrm' ? 'OSRM Vial' : 'Respaldo Haversine'}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {displayedStops.length === 0
                    ? 'Selecciona servicios pendientes o agrega paradas manuales para trazar y optimizar el recorrido.'
                    : `${displayedStops.length} ${displayedStops.length === 1 ? 'parada seleccionada' : 'paradas seleccionadas'} · Salida desde ${selectedDepot.label}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={handleOptimize}
                  disabled={stops.length === 0 || isOptimizing}
                  className="h-9"
                >
                  <Sparkles data-icon="inline-start" />
                  {isOptimizing ? 'Optimizando…' : 'Optimizar ruta'}
                </Button>
                {stops.length > 0 && (
                  <Button type="button" variant="outline" onClick={clearStops} className="h-9">
                    Limpiar
                  </Button>
                )}
              </div>
            </div>

            {activeWarning && (
              <p className="flex items-start gap-2 rounded-lg border border-accent bg-accent/20 px-3 py-2 text-xs text-foreground">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>{activeWarning}</span>
              </p>
            )}

            {activeDistanceKm !== null && activeDurationMin !== null && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border bg-background p-3">
                  <p className="text-xs text-muted-foreground">Distancia total</p>
                  <p className="font-mono text-xl font-semibold tabular-nums">
                    {activeDistanceKm} km
                  </p>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <p className="text-xs text-muted-foreground">Tiempo estimado</p>
                  <p className="font-mono text-xl font-semibold tabular-nums">
                    {formatDuration(activeDurationMin)}
                  </p>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <p className="text-xs text-muted-foreground">Ahorro estimado</p>
                  <p className="font-mono text-xl font-semibold tabular-nums">
                    {optimizedResult ? (
                      <>
                        {optimizedResult.savedDistanceKm} km
                        {optimizedResult.savedPercent > 0 && (
                          <span className="ml-1 text-xs font-medium text-muted-foreground">
                            (-{optimizedResult.savedPercent}%)
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-sm font-normal text-muted-foreground">Sin optimizar</span>
                    )}
                  </p>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <p className="text-xs text-muted-foreground">Orden original</p>
                  <p className="font-mono text-xl font-semibold tabular-nums text-muted-foreground">
                    {optimizedResult ? `${optimizedResult.originalDistanceKm} km` : `${activeDistanceKm} km`}
                  </p>
                </div>
              </div>
            )}

            {displayedStops.length > 0 && (
              <ol className="flex flex-col gap-2">
                {displayedStops.map((stop, index) => (
                  <li
                    key={stop.id}
                    className="flex flex-col gap-2 rounded-lg border bg-background p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={cn(
                          'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold',
                          stop.priority === 'alta'
                            ? 'bg-accent text-accent-foreground'
                            : 'bg-primary text-primary-foreground',
                        )}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {stop.reference && (
                            <span className="font-mono text-xs text-muted-foreground">{stop.reference}</span>
                          )}
                          <span className="text-sm font-semibold">{stop.client}</span>
                          <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
                            {stop.vendor}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{stop.address}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <select
                        aria-label={`Prioridad de ${stop.client}`}
                        value={stop.priority}
                        onChange={(e) => updateStopPriority(stop.id, e.target.value as RoutePriority)}
                        className="h-7 rounded-md border border-input bg-card px-2 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <option value="normal">Peso: Normal</option>
                        <option value="alta">Peso: Alta (urgente)</option>
                      </select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Quitar parada ${stop.client}`}
                        onClick={() => removeStop(stop.id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
            )}

            {displayedStops.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t pt-4">
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted"
                >
                  <ExternalLink className="size-4" />
                  Abrir ruta en Google Maps
                </a>

                <Button
                  type="button"
                  onClick={handleCompleteDispatch}
                  disabled={!activeDistanceKm || isCompleting || isLoadingRoute || isOptimizing}
                  className="h-9"
                >
                  <Route data-icon="inline-start" />
                  {isCompleting ? 'Registrando…' : 'Registrar ruta / Completar despacho'}
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* Panel lateral derecho: Servicios pendientes + Parada manual */}
        <aside className="flex flex-col gap-5">
          {/* Servicios pendientes por vendedor */}
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold">Servicios pendientes</h3>
                <p className="text-xs text-muted-foreground">
                  {pendingAgendaEntries.length} entregas disponibles para {routeDate}
                </p>
              </div>
              {filteredAgendaEntries.length > 0 && (
                <Button type="button" variant="secondary" size="sm" onClick={selectAllFiltered}>
                  Agregar todos
                </Button>
              )}
            </div>

            {vendors.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setVendorFilter('todos')}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                    vendorFilter === 'todos'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-muted',
                  )}
                >
                  Todos ({pendingAgendaEntries.length})
                </button>
                {vendors.map((vendor) => {
                  const count = pendingAgendaEntries.filter(
                    (e) => (e.vendor?.trim() || 'Sin vendedor') === vendor,
                  ).length
                  const active = vendorFilter === vendor
                  return (
                    <button
                      key={vendor}
                      type="button"
                      onClick={() => setVendorFilter(vendor)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:bg-muted',
                      )}
                    >
                      {vendor} ({count})
                    </button>
                  )
                })}
              </div>
            )}

            {filteredAgendaEntries.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                No hay servicios pendientes en esta fecha para el filtro seleccionado.
              </p>
            ) : (
              <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
                {filteredAgendaEntries.map((entry) => {
                  const isSelected = selectedEntryIds.has(entry.id)
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => toggleAgendaEntry(entry)}
                        className={cn(
                          'flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left transition-colors',
                          isSelected
                            ? 'border-primary bg-primary/5'
                            : 'border-border bg-background hover:bg-muted/60',
                        )}
                      >
                        <input
                          type="checkbox"
                          readOnly
                          checked={isSelected}
                          aria-label={`Incluir ${entry.client}`}
                          className="mt-1 size-4 accent-primary"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium">{entry.client}</span>
                            <span className="shrink-0 whitespace-nowrap font-mono text-xs text-muted-foreground">
                              {entry.reference}
                            </span>
                          </div>
                          <p className="truncate text-xs text-muted-foreground">{entry.destination}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Vendedor: {entry.vendor || 'Sin vendedor'}
                          </p>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Agregar parada manual (colapsado por defecto) */}
          <div className="rounded-xl border bg-card">
            <button
              type="button"
              aria-expanded={showManualForm}
              onClick={() => {
                setShowManualForm((prev) => {
                  const next = !prev
                  if (!next) setPickMode(false)
                  return next
                })
              }}
              className="flex w-full items-center justify-between gap-2 px-5 py-3.5 text-left text-sm font-medium transition-colors hover:bg-muted/50"
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="size-4 text-muted-foreground" />
                Agregar parada manual
              </span>
              <ChevronDown
                className={cn(
                  'size-4 text-muted-foreground transition-transform',
                  showManualForm && 'rotate-180',
                )}
              />
            </button>

            {showManualForm && (
              <form onSubmit={handleAddManualStop} className="flex flex-col gap-3.5 border-t p-5 pt-4">
                <p className="text-xs text-muted-foreground">
                  Usa una zona rápida, busca en OpenStreetMap o haz clic en el mapa.
                </p>

                <label className="flex flex-col gap-1 text-sm font-medium">
                  Cliente
                  <input
                    type="text"
                    required
                    value={manualClient}
                    onChange={(e) => setManualClient(e.target.value)}
                    placeholder="Ej. Abasto El Parque"
                    className={fieldClassName}
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Vendedor
                    <input
                      type="text"
                      value={manualVendor}
                      onChange={(e) => setManualVendor(e.target.value)}
                      placeholder="María Rodríguez"
                      className={fieldClassName}
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Peso de ruta
                    <select
                      value={manualPriority}
                      onChange={(e) => setManualPriority(e.target.value as RoutePriority)}
                      className={fieldClassName}
                    >
                      <option value="normal">Normal</option>
                      <option value="alta">Alta (urgente)</option>
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-sm font-medium">
                  Zona rápida (Carabobo)
                  <select
                    defaultValue=""
                    onChange={(e) => handlePresetSelect(e.target.value)}
                    className={fieldClassName}
                  >
                    <option value="" disabled>
                      Seleccionar ubicación rápida…
                    </option>
                    {CARABOBO_LOCATION_PRESETS.filter((p) => !p.isDepot).map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium" htmlFor="manual-address">
                    Dirección
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="manual-address"
                      type="text"
                      required
                      value={manualAddress}
                      onChange={(e) => setManualAddress(e.target.value)}
                      placeholder="Av. Bolívar, Valencia"
                      className={fieldClassName}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Buscar coordenadas con OpenStreetMap"
                      disabled={geoLoading || !manualAddress.trim()}
                      onClick={handleGeocodeSearch}
                    >
                      <Search />
                    </Button>
                  </div>
                </div>

                {geoResults.length > 1 && (
                  <ul className="flex flex-col gap-1 rounded-lg border bg-background p-2 text-xs">
                    {geoResults.map((res) => (
                      <li key={`${res.coordinates.lat}-${res.coordinates.lng}`}>
                        <button
                          type="button"
                          onClick={() => {
                            setManualLat(res.coordinates.lat.toFixed(5))
                            setManualLng(res.coordinates.lng.toFixed(5))
                            setGeoResults([])
                          }}
                          className="flex w-full items-start gap-1.5 rounded px-2 py-1 text-left hover:bg-muted"
                        >
                          <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                          <span className="line-clamp-2">{res.displayName}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {geoError && <p className="text-xs text-destructive">{geoError}</p>}

                {/* Toggle discreto para coordenadas avanzadas */}
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    aria-expanded={showAdvancedCoords}
                    onClick={() => setShowAdvancedCoords((prev) => !prev)}
                    className="inline-flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ChevronDown
                        className={cn('size-3.5 transition-transform', showAdvancedCoords && 'rotate-180')}
                      />
                      Coordenadas avanzadas
                    </span>
                    {manualLat && manualLng && (
                      <span className="font-mono text-[11px] tabular-nums">
                        {manualLat}, {manualLng}
                      </span>
                    )}
                  </button>

                  {showAdvancedCoords && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                        Latitud
                        <input
                          type="number"
                          step="any"
                          value={manualLat}
                          onChange={(e) => setManualLat(e.target.value)}
                          placeholder="10.2145"
                          className={fieldClassName}
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                        Longitud
                        <input
                          type="number"
                          step="any"
                          value={manualLng}
                          onChange={(e) => setManualLng(e.target.value)}
                          placeholder="-68.0078"
                          className={fieldClassName}
                        />
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={pickMode ? 'secondary' : 'outline'}
                    onClick={() => setPickMode((prev) => !prev)}
                    className="h-9 flex-1"
                  >
                    <Crosshair data-icon="inline-start" />
                    {pickMode ? 'Cancelar selección' : 'Elegir en el mapa'}
                  </Button>
                  <Button type="submit" className="h-9 flex-1">
                    <Plus data-icon="inline-start" />
                    Agregar parada
                  </Button>
                </div>

                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Navigation className="size-3.5 shrink-0" />
                  Las paradas con peso Alta se priorizan antes de optimizar por cercanía.
                </p>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

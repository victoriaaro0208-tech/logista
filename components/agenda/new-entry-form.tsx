import { useState, type FormEvent } from 'react'
import { ChevronDown, MapPin, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ENTRY_TYPES, ENTRY_TYPE_LABELS } from '@/lib/agenda/types'
import { CARABOBO_LOCATION_PRESETS, geocodeAddressCarabobo } from '@/lib/locations'
import { cn } from '@/lib/utils'

type NewEntryFormProps = {
  date: string
  vehicleOptions?: string[]
  onCreate: (fields: Record<string, string | number | undefined>) => Promise<boolean>
}

const fieldClassName =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

export function NewEntryForm({ date, vehicleOptions = [], onCreate }: NewEntryFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [destination, setDestination] = useState('')
  const [destLat, setDestLat] = useState('')
  const [destLng, setDestLng] = useState('')
  const [showCoords, setShowCoords] = useState(false)
  const [presetKey, setPresetKey] = useState('')
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoHint, setGeoHint] = useState<string | null>(null)

  function handlePresetChange(presetId: string) {
    setPresetKey(presetId)
    const preset = CARABOBO_LOCATION_PRESETS.find((item) => item.id === presetId)
    if (!preset) return
    setDestination(preset.address)
    setDestLat(String(preset.coordinates.lat))
    setDestLng(String(preset.coordinates.lng))
    setGeoHint(`Coordenadas cargadas: ${preset.label}`)
  }

  async function handleGeocode() {
    if (!destination.trim()) return
    setGeoLoading(true)
    setGeoHint(null)
    const results = await geocodeAddressCarabobo(destination)
    setGeoLoading(false)
    if (results.length > 0) {
      setDestLat(results[0].coordinates.lat.toFixed(5))
      setDestLng(results[0].coordinates.lng.toFixed(5))
      setGeoHint('Coordenadas encontradas con OpenStreetMap.')
    } else {
      setGeoHint('No se encontraron coordenadas exactas; puedes seleccionar una zona rápida.')
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(
      Array.from(new FormData(form).entries(), ([key, value]) => [key, String(value)]),
    )

    setIsSubmitting(true)
    const created = await onCreate({
      ...fields,
      destination,
      destLat: destLat ? Number.parseFloat(destLat) : undefined,
      destLng: destLng ? Number.parseFloat(destLng) : undefined,
      date,
    })
    setIsSubmitting(false)

    if (created) {
      form.reset()
      setDestination('')
      setDestLat('')
      setDestLng('')
      setPresetKey('')
      setGeoHint(null)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Nuevo servicio</h2>
        <p className="text-sm text-muted-foreground">Se agendará en la fecha seleccionada.</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Hora
          <input name="time" type="time" required className={fieldClassName} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Tipo
          <select name="type" defaultValue="entrega" className={fieldClassName}>
            {ENTRY_TYPES.map((type) => (
              <option key={type} value={type}>
                {ENTRY_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Referencia
          <input name="reference" type="text" required maxLength={30} placeholder="OC-2510" className={fieldClassName} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          <span>
            Vendedor <span className="font-normal text-muted-foreground">(opc.)</span>
          </span>
          <input
            name="vendor"
            type="text"
            maxLength={80}
            placeholder="María Rodríguez"
            className={fieldClassName}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Cliente
        <input name="client" type="text" required maxLength={120} className={fieldClassName} />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Origen
        <input
          name="origin"
          type="text"
          required
          maxLength={160}
          defaultValue="Depósito central (Valencia)"
          className={fieldClassName}
        />
      </label>

      <div className="flex flex-col gap-2 rounded-lg border bg-background/60 p-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Zona rápida en Carabobo (opcional)
          <select
            value={presetKey}
            onChange={(e) => handlePresetChange(e.target.value)}
            className={fieldClassName}
          >
            <option value="">Seleccionar ubicación…</option>
            {CARABOBO_LOCATION_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium" htmlFor="new-entry-destination">
            Destino
          </label>
          <div className="flex gap-1.5">
            <input
              id="new-entry-destination"
              name="destination"
              type="text"
              required
              maxLength={160}
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Av. Bolívar Norte, Valencia"
              className={fieldClassName}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Ubicar dirección en OpenStreetMap"
              disabled={geoLoading || !destination.trim()}
              onClick={handleGeocode}
            >
              <Search />
            </Button>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={showCoords}
          onClick={() => setShowCoords((prev) => !prev)}
          className="inline-flex items-center justify-between gap-2 pt-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="inline-flex items-center gap-1.5">
            <ChevronDown className={cn('size-3.5 transition-transform', showCoords && 'rotate-180')} />
            Coordenadas opcionales
          </span>
          {destLat && destLng && (
            <span className="font-mono text-[11px] tabular-nums">
              {destLat}, {destLng}
            </span>
          )}
        </button>

        {showCoords && (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Latitud (opc.)
              <input
                type="number"
                step="any"
                value={destLat}
                onChange={(e) => setDestLat(e.target.value)}
                placeholder="10.2145"
                className={fieldClassName}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Longitud (opc.)
              <input
                type="number"
                step="any"
                value={destLng}
                onChange={(e) => setDestLng(e.target.value)}
                placeholder="-68.0078"
                className={fieldClassName}
              />
            </label>
          </div>
        )}

        {geoHint && (
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <MapPin className="size-3 shrink-0" />
            {geoHint}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Conductor
          <input name="driver" type="text" required maxLength={80} className={fieldClassName} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Vehículo
          <select name="vehicle" required defaultValue={vehicleOptions[0] ?? ''} className={fieldClassName}>
            {vehicleOptions.length === 0 ? (
              <option value="" disabled>
                Sin vehículos en flota
              </option>
            ) : (
              vehicleOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Notas <span className="font-normal text-muted-foreground">(opcional)</span>
        <textarea name="notes" rows={3} maxLength={500} className={fieldClassName} />
      </label>

      <Button type="submit" disabled={isSubmitting} className="h-9 w-full">
        <Plus data-icon="inline-start" />
        {isSubmitting ? 'Guardando…' : 'Agendar servicio'}
      </Button>
    </form>
  )
}

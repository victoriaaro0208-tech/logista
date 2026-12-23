import { isEntryType, type EntryType, type NewAgendaEntry } from './types'

type TextField = Exclude<keyof NewAgendaEntry, 'date' | 'time' | 'type' | 'destLat' | 'destLng'>

type TextFieldRule = {
  key: TextField
  label: string
  maxLength: number
  optional?: boolean
}

type ParseResult = { ok: true; data: NewAgendaEntry } | { ok: false; error: string }

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

const TEXT_FIELD_RULES: TextFieldRule[] = [
  { key: 'reference', label: 'La referencia', maxLength: 30 },
  { key: 'client', label: 'El cliente', maxLength: 120 },
  { key: 'vendor', label: 'El vendedor', maxLength: 80, optional: true },
  { key: 'origin', label: 'El origen', maxLength: 160 },
  { key: 'destination', label: 'El destino', maxLength: 160 },
  { key: 'driver', label: 'El conductor', maxLength: 80 },
  { key: 'vehicle', label: 'El vehículo', maxLength: 80 },
  { key: 'notes', label: 'Las notas', maxLength: 500, optional: true },
]

const fail = (error: string): ParseResult => ({ ok: false, error })

function parseOptionalCoord(raw: unknown, min: number, max: number): number | undefined | null {
  if (raw === undefined || raw === null || raw === '') return undefined
  const num = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(num) || num < min || num > max) return null
  return num
}

export function parseNewEntry(input: unknown): ParseResult {
  if (typeof input !== 'object' || input === null) {
    return fail('Los datos del servicio no son válidos')
  }

  const record = input as Record<string, unknown>
  const { date, time, type } = record

  if (typeof date !== 'string' || !DATE_PATTERN.test(date)) return fail('La fecha no es válida')
  if (typeof time !== 'string' || !TIME_PATTERN.test(time)) return fail('La hora no es válida')
  if (!isEntryType(type)) return fail('El tipo de servicio no es válido')

  const text = {} as Record<TextField, string>
  for (const rule of TEXT_FIELD_RULES) {
    const raw = record[rule.key]
    const value = typeof raw === 'string' ? raw.trim() : ''
    if (!rule.optional && value.length === 0) return fail(`${rule.label} es obligatorio`)
    if (value.length > rule.maxLength) {
      return fail(`${rule.label} no puede superar los ${rule.maxLength} caracteres`)
    }
    text[rule.key] = value
  }

  const destLat = parseOptionalCoord(record.destLat, -90, 90)
  const destLng = parseOptionalCoord(record.destLng, -180, 180)
  if (destLat === null || destLng === null) {
    return fail('Las coordenadas de destino no son válidas')
  }

  return {
    ok: true,
    data: {
      date,
      time,
      type: type as EntryType,
      reference: text.reference,
      client: text.client,
      vendor: text.vendor || undefined,
      origin: text.origin,
      destination: text.destination,
      destLat,
      destLng,
      driver: text.driver,
      vehicle: text.vehicle,
      notes: text.notes,
    },
  }
}

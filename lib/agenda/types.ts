export const ENTRY_TYPES = ['entrega', 'recogida', 'transferencia'] as const
export const ENTRY_STATUSES = ['programado', 'en_ruta', 'completado', 'retrasado'] as const

export type EntryType = (typeof ENTRY_TYPES)[number]
export type EntryStatus = (typeof ENTRY_STATUSES)[number]

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  entrega: 'Entrega',
  recogida: 'Recogida',
  transferencia: 'Transferencia',
}

export const ENTRY_STATUS_LABELS: Record<EntryStatus, string> = {
  programado: 'Programado',
  en_ruta: 'En ruta',
  completado: 'Completado',
  retrasado: 'Retrasado',
}

export type AgendaEntry = {
  id: string
  date: string
  time: string
  type: EntryType
  reference: string
  client: string
  vendor?: string
  origin: string
  destination: string
  destLat?: number
  destLng?: number
  driver: string
  vehicle: string
  notes: string
  status: EntryStatus
}

export type NewAgendaEntry = Omit<AgendaEntry, 'id' | 'status'>

export function isEntryType(value: unknown): value is EntryType {
  return typeof value === 'string' && (ENTRY_TYPES as readonly string[]).includes(value)
}

export function isEntryStatus(value: unknown): value is EntryStatus {
  return typeof value === 'string' && (ENTRY_STATUSES as readonly string[]).includes(value)
}

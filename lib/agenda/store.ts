import { randomUUID } from 'node:crypto'
import { shiftDate, todayISO } from './dates'
import type { AgendaEntry, EntryStatus, NewAgendaEntry } from './types'

// Kept on globalThis so the entries survive dev-server hot reloads.
const globalForAgenda = globalThis as typeof globalThis & { agendaEntries?: AgendaEntry[] }

function compareEntries(a: AgendaEntry, b: AgendaEntry): number {
  return a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
}

function createSeedEntries(): AgendaEntry[] {
  const today = todayISO()
  const tomorrow = shiftDate(today, 1)
  const seeds: Omit<AgendaEntry, 'id'>[] = [
    { date: today, time: '07:30', type: 'recogida', reference: 'OC-2481', client: 'Distribuidora Sol', origin: 'Depósito central', destination: 'Muelle 3', driver: 'Carlos Méndez', vehicle: 'Camión 12 · AB 123 CD', notes: '', status: 'completado' },
    { date: today, time: '09:00', type: 'entrega', reference: 'OC-2483', client: 'Farmacia Vida', origin: 'Depósito central', destination: 'Av. Libertad 1450', driver: 'Laura Gómez', vehicle: 'Furgón 4', notes: 'Entregar solo con firma del encargado.', status: 'en_ruta' },
    { date: today, time: '10:30', type: 'transferencia', reference: 'TR-0912', client: 'Uso interno', origin: 'Depósito central', destination: 'Depósito norte', driver: 'Jorge Ruiz', vehicle: 'Camión 7', notes: '', status: 'programado' },
    { date: today, time: '12:00', type: 'entrega', reference: 'OC-2490', client: 'Supermercados Costa', origin: 'Depósito central', destination: 'Ruta 9, km 14', driver: 'Ana Torres', vehicle: 'Furgón 2', notes: 'Tráfico en la autopista. Cliente avisado.', status: 'retrasado' },
    { date: today, time: '15:00', type: 'entrega', reference: 'OC-2495', client: 'Constructora Río', origin: 'Depósito central', destination: 'Calle 27 de Abril 880', driver: 'Carlos Méndez', vehicle: 'Camión 12 · AB 123 CD', notes: '', status: 'programado' },
    { date: today, time: '17:30', type: 'recogida', reference: 'OC-2499', client: 'Industrias Mateo', origin: 'Parque industrial, nave 8', destination: 'Depósito central', driver: 'Laura Gómez', vehicle: 'Furgón 4', notes: '', status: 'programado' },
    { date: tomorrow, time: '08:00', type: 'entrega', reference: 'OC-2502', client: 'Hotel Mirador', origin: 'Depósito central', destination: 'Costanera 200', driver: 'Ana Torres', vehicle: 'Furgón 2', notes: '', status: 'programado' },
    { date: tomorrow, time: '11:00', type: 'transferencia', reference: 'TR-0915', client: 'Uso interno', origin: 'Depósito norte', destination: 'Depósito central', driver: 'Jorge Ruiz', vehicle: 'Camión 7', notes: '', status: 'programado' },
  ]
  return seeds.map((seed) => ({ ...seed, id: randomUUID() }))
}

const entries = (globalForAgenda.agendaEntries ??= createSeedEntries())

export function listEntries(): AgendaEntry[] {
  return [...entries].sort(compareEntries)
}

export function createEntry(input: NewAgendaEntry): AgendaEntry {
  const entry: AgendaEntry = { ...input, id: randomUUID(), status: 'programado' }
  entries.push(entry)
  return entry
}

export function updateEntryStatus(id: string, status: EntryStatus): AgendaEntry | undefined {
  const entry = entries.find((candidate) => candidate.id === id)
  if (!entry) return undefined
  entry.status = status
  return entry
}

export function deleteEntry(id: string): boolean {
  const index = entries.findIndex((candidate) => candidate.id === id)
  if (index === -1) return false
  entries.splice(index, 1)
  return true
}

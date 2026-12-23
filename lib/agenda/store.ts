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
    {
      date: today,
      time: '07:30',
      type: 'entrega',
      reference: 'OC-2481',
      client: 'Distribuidora Sol Valencia',
      vendor: 'María Rodríguez',
      origin: 'Depósito central (Valencia)',
      destination: 'Av. Bolívar Norte, Urb. El Viñedo, Valencia',
      destLat: 10.2145,
      destLng: -68.0078,
      driver: 'Carlos Méndez',
      vehicle: 'Camión 12 · AB 123 CD',
      notes: 'Recepción por muelle lateral antes de las 11:00.',
      status: 'programado',
    },
    {
      date: today,
      time: '08:15',
      type: 'entrega',
      reference: 'OC-2483',
      client: 'Farmacia Vida Naguanagua',
      vendor: 'María Rodríguez',
      origin: 'Depósito central (Valencia)',
      destination: 'Av. Universidad, C.C. La Granja, Naguanagua',
      destLat: 10.2512,
      destLng: -68.0054,
      driver: 'Carlos Méndez',
      vehicle: 'Camión 12 · AB 123 CD',
      notes: 'Entregar solo con firma del encargado.',
      status: 'programado',
    },
    {
      date: today,
      time: '09:00',
      type: 'entrega',
      reference: 'OC-2486',
      client: 'Supermercados Costa San Diego',
      vendor: 'Pedro Castillo',
      origin: 'Depósito central (Valencia)',
      destination: 'Av. Don Julio Centeno, C.C. Fin de Siglo, San Diego',
      destLat: 10.2364,
      destLng: -67.9585,
      driver: 'Laura Gómez',
      vehicle: 'Furgón 4',
      notes: 'Pedido refrigerado, prioridad de descarga.',
      status: 'programado',
    },
    {
      date: today,
      time: '09:45',
      type: 'entrega',
      reference: 'OC-2490',
      client: 'Ferretería Industrial Castillito',
      vendor: 'Pedro Castillo',
      origin: 'Depósito central (Valencia)',
      destination: 'Zona Industrial Castillito, Calle 103, San Diego',
      destLat: 10.1972,
      destLng: -67.9538,
      driver: 'Laura Gómez',
      vehicle: 'Furgón 4',
      notes: '',
      status: 'en_ruta',
    },
    {
      date: today,
      time: '10:30',
      type: 'entrega',
      reference: 'OC-2492',
      client: 'Comercializadora Guacara Centro',
      vendor: 'Sofía Vargas',
      origin: 'Depósito central (Valencia)',
      destination: 'Carretera Nacional, Centro de Guacara',
      destLat: 10.2268,
      destLng: -67.8772,
      driver: 'Jorge Ruiz',
      vehicle: 'Camión 7',
      notes: 'Confirmar acceso de camión por calle lateral.',
      status: 'programado',
    },
    {
      date: today,
      time: '11:30',
      type: 'entrega',
      reference: 'OC-2495',
      client: 'Constructora Río Alianza',
      vendor: 'Sofía Vargas',
      origin: 'Depósito central (Valencia)',
      destination: 'Av. Principal de Ciudad Alianza, Guacara',
      destLat: 10.2075,
      destLng: -67.8935,
      driver: 'Jorge Ruiz',
      vehicle: 'Camión 7',
      notes: '',
      status: 'programado',
    },
    {
      date: today,
      time: '13:30',
      type: 'entrega',
      reference: 'OC-2497',
      client: 'Automercado Prebo Express',
      vendor: 'María Rodríguez',
      origin: 'Depósito central (Valencia)',
      destination: 'Av. Andrés Eloy Blanco, Urb. Prebo, Valencia',
      destLat: 10.2218,
      destLng: -68.0172,
      driver: 'Ana Torres',
      vehicle: 'Furgón 2',
      notes: 'Tráfico en Autopista del Este. Cliente avisado.',
      status: 'retrasado',
    },
    {
      date: today,
      time: '15:00',
      type: 'entrega',
      reference: 'OC-2499',
      client: 'Inversiones San Blas C.A.',
      vendor: 'Pedro Castillo',
      origin: 'Depósito central (Valencia)',
      destination: 'Av. Lara con Calle Michelena, San Blas, Valencia',
      destLat: 10.1812,
      destLng: -67.9945,
      driver: 'Ana Torres',
      vehicle: 'Furgón 2',
      notes: '',
      status: 'programado',
    },
    {
      date: today,
      time: '16:30',
      type: 'recogida',
      reference: 'OC-2501',
      client: 'Industrias Mateo',
      vendor: 'Sofía Vargas',
      origin: 'Av. Este-Oeste, La Isabelica, Valencia',
      destination: 'Depósito central (Valencia)',
      destLat: 10.1565,
      destLng: -67.9532,
      driver: 'Carlos Méndez',
      vehicle: 'Camión 12 · AB 123 CD',
      notes: 'Retiro de devoluciones embaladas.',
      status: 'completado',
    },
    {
      date: tomorrow,
      time: '08:00',
      type: 'entrega',
      reference: 'OC-2504',
      client: 'Hotel Tazajal Plaza',
      vendor: 'María Rodríguez',
      origin: 'Depósito central (Valencia)',
      destination: 'Urb. Tazajal, Autopista del Este, Naguanagua',
      destLat: 10.2428,
      destLng: -67.9941,
      driver: 'Ana Torres',
      vehicle: 'Furgón 2',
      notes: '',
      status: 'programado',
    },
    {
      date: tomorrow,
      time: '11:00',
      type: 'transferencia',
      reference: 'TR-0915',
      client: 'Uso interno',
      origin: 'Depósito norte (Naguanagua)',
      destination: 'Depósito central (Valencia)',
      destLat: 10.1495,
      destLng: -67.971,
      driver: 'Jorge Ruiz',
      vehicle: 'Camión 7',
      notes: 'Reposición de inventario semanal.',
      status: 'programado',
    },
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

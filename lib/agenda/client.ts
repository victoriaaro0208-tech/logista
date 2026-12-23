import type { AgendaEntry, EntryStatus } from './types'

export const AGENDA_ENDPOINT = '/api/agenda'

const GENERIC_ERROR = 'No se pudo completar la operación. Intenta de nuevo.'

async function readErrorMessage(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: string } | null
  return body?.error ?? GENERIC_ERROR
}

export async function fetchEntries(): Promise<AgendaEntry[]> {
  const response = await fetch(AGENDA_ENDPOINT)
  if (!response.ok) throw new Error(await readErrorMessage(response))
  const body = (await response.json()) as { entries: AgendaEntry[] }
  return body.entries
}

export async function createEntry(fields: Record<string, string | number | undefined>): Promise<void> {
  const response = await fetch(AGENDA_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  })
  if (!response.ok) throw new Error(await readErrorMessage(response))
}

export async function updateEntryStatus(id: string, status: EntryStatus): Promise<void> {
  const response = await fetch(`${AGENDA_ENDPOINT}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  })
  if (!response.ok) throw new Error(await readErrorMessage(response))
}

export async function deleteEntry(id: string): Promise<void> {
  const response = await fetch(`${AGENDA_ENDPOINT}/${id}`, { method: 'DELETE' })
  if (!response.ok) throw new Error(await readErrorMessage(response))
}

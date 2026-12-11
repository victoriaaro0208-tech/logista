import { NextResponse } from 'next/server'
import { deleteEntry, updateEntryStatus } from '@/lib/agenda/store'
import { isEntryStatus } from '@/lib/agenda/types'

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params
  const body: unknown = await request.json().catch(() => null)
  const status = typeof body === 'object' && body !== null ? (body as { status?: unknown }).status : undefined

  if (!isEntryStatus(status)) {
    return NextResponse.json({ error: 'El estado no es válido' }, { status: 400 })
  }

  const entry = updateEntryStatus(id, status)
  if (!entry) {
    return NextResponse.json({ error: 'El servicio no existe' }, { status: 404 })
  }

  return NextResponse.json({ entry })
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params

  if (!deleteEntry(id)) {
    return NextResponse.json({ error: 'El servicio no existe' }, { status: 404 })
  }

  return new NextResponse(null, { status: 204 })
}

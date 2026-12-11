import { NextResponse } from 'next/server'
import { createEntry, listEntries } from '@/lib/agenda/store'
import { parseNewEntry } from '@/lib/agenda/validation'

export async function GET() {
  return NextResponse.json({ entries: listEntries() })
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  const parsed = parseNewEntry(body)

  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  return NextResponse.json({ entry: createEntry(parsed.data) }, { status: 201 })
}

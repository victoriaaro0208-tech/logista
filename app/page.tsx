import { AgendaApp } from '@/components/agenda/agenda-app'
import { todayISO } from '@/lib/agenda/dates'

export const dynamic = 'force-dynamic'

export default function Page() {
  return (
    <main className="min-h-screen">
      <AgendaApp initialDate={todayISO()} />
    </main>
  )
}

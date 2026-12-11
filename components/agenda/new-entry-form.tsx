import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ENTRY_TYPES, ENTRY_TYPE_LABELS } from '@/lib/agenda/types'

type NewEntryFormProps = {
  date: string
  onCreate: (fields: Record<string, string>) => Promise<boolean>
}

const fieldClassName =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

export function NewEntryForm({ date, onCreate }: NewEntryFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(
      Array.from(new FormData(form).entries(), ([key, value]) => [key, String(value)]),
    )

    setIsSubmitting(true)
    const created = await onCreate({ ...fields, date })
    setIsSubmitting(false)

    if (created) form.reset()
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

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Referencia
        <input name="reference" type="text" required maxLength={30} placeholder="OC-2510" className={fieldClassName} />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Cliente
        <input name="client" type="text" required maxLength={120} className={fieldClassName} />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Origen
        <input name="origin" type="text" required maxLength={160} className={fieldClassName} />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Destino
        <input name="destination" type="text" required maxLength={160} className={fieldClassName} />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Conductor
          <input name="driver" type="text" required maxLength={80} className={fieldClassName} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Vehículo
          <input name="vehicle" type="text" required maxLength={80} className={fieldClassName} />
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

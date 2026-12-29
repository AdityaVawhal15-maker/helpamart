import { useEffect, useState } from 'react'
import { CalendarOff, Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/components/ui/Toast'

type Block = { id: string; starts_at: string; ends_at: string }

export default function TimeOff({ mentor }: { mentor: string }) {
  const [blocks, setBlocks] = useState<Block[]>([])
  const [revision, reload] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    let live = true
    supabase
      .from('hm_exceptions')
      .select('id,starts_at,ends_at')
      .eq('mentor_id', mentor)
      .gt('ends_at', new Date().toISOString())
      .order('starts_at')
      .limit(50)
      .then(({ data, error }) => {
        if (!live) return
        if (error) toast('Unable to load time off.', 'error')
        else setBlocks(data || [])
      })
    return () => {
      live = false
    }
  }, [mentor, revision, toast])

  async function update(formOrId: FormData | string, formEl?: HTMLFormElement | null) {
    const table = supabase.from('hm_exceptions')
    if (typeof formOrId === 'string') {
      const { error } = await table.delete().eq('id', formOrId).eq('mentor_id', mentor).select('id').single()
      if (error) toast('Unable to remove time-off block.', 'error')
      else {
        toast('Time-off block removed.', 'success')
        reload(n => n + 1)
      }
      return
    }

    const startRaw = String(formOrId.get('start') || '')
    const endRaw = String(formOrId.get('end') || '')
    const startMs = Date.parse(startRaw)
    const endMs = Date.parse(endRaw)
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      toast('End time must be after start time.', 'error')
      return
    }

    setSubmitting(true)
    const { error } = await table
      .insert({
        mentor_id: mentor,
        starts_at: new Date(startMs).toISOString(),
        ends_at: new Date(endMs).toISOString(),
      })
      .select('id')
      .single()
    setSubmitting(false)

    if (error) {
      toast('Check the time range and any existing reservations.', 'error')
    } else {
      formEl?.reset()
      toast('Time off blocked on calendar.', 'success')
      reload(n => n + 1)
    }
  }

  return (
    <section className="rounded-[24px] border border-[#E6DFDA] bg-[#FFFFFF] p-5 sm:p-7 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-[20px] font-bold text-[#201E20] flex items-center gap-2">
            <CalendarOff className="h-5 w-5 text-[#501C2B]" aria-hidden="true" />
            Date-Specific Time Off
          </h2>
          <p className="text-[13.5px] text-[#615D60] mt-0.5">
            Times use this device’s timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).
          </p>
        </div>
      </div>

      <form
        className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end"
        onSubmit={e => {
          e.preventDefault()
          void update(new FormData(e.currentTarget), e.currentTarget)
        }}
      >
        <label className="space-y-1.5 text-[13px] font-medium text-[#201E20]">
          <span>Start</span>
          <input className="hm-ed-input !min-h-[44px]" type="datetime-local" required name="start" />
        </label>
        <label className="space-y-1.5 text-[13px] font-medium text-[#201E20]">
          <span>End</span>
          <input className="hm-ed-input !min-h-[44px]" type="datetime-local" required name="end" />
        </label>
        <button type="submit" disabled={submitting} className="hm-ed-btn-secondary !min-h-[44px]">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {submitting ? 'Blocking…' : 'Block Time'}
        </button>
      </form>

      {blocks.length > 0 && (
        <ul className="divide-y divide-[#E6DFDA] border-t border-[#E6DFDA]">
          {blocks.map(b => (
            <li key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-[13.5px]">
              <span className="text-[#201E20] font-medium tabular-nums">
                {new Date(b.starts_at).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}{' '}
                –{' '}
                {new Date(b.ends_at).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
              <button
                type="button"
                onClick={() => void update(b.id)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E6DFDA] px-3 py-1.5 text-[12.5px] font-semibold text-[#501C2B] hover:bg-[#FAF7F2] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

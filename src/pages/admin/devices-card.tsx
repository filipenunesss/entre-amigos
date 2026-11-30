import { useState } from 'react'
import { CircleHelp, Monitor, Smartphone, Tablet, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import type { DeviceStat } from '@/lib/admin'
import { ProgressRow, Segmented } from './ui'
import { number, type Tone } from './utils'

type Role = 'all' | DeviceStat['role']

const roles: { value: Role; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'organizer', label: 'Organizadores' },
  { value: 'participant', label: 'Participantes' },
]

const kinds: { key: DeviceStat['device']; label: string; icon: LucideIcon; tone: Tone }[] = [
  { key: 'mobile', label: 'Celular', icon: Smartphone, tone: 'blue' },
  { key: 'desktop', label: 'Computador', icon: Monitor, tone: 'warm' },
  { key: 'tablet', label: 'Tablet', icon: Tablet, tone: 'pink' },
  { key: 'unknown', label: 'Não identificado', icon: CircleHelp, tone: 'green' },
]

export function DevicesCard({ devices, days }: { devices: DeviceStat[]; days: number }) {
  const [role, setRole] = useState<Role>('all')
  const rows = role === 'all' ? devices : devices.filter((item) => item.role === role)
  const total = rows.reduce((sum, item) => sum + item.total, 0)
  const byKind = (key: DeviceStat['device']) => rows.filter((item) => item.device === key).reduce((sum, item) => sum + item.total, 0)

  const systems = [...rows.reduce((map, item) => map.set(item.os, (map.get(item.os) ?? 0) + item.total), new Map<string, number>())].sort(
    (a, b) => b[1] - a[1],
  )

  return (
    <Card title="Dispositivos" description={`Últimos ${days} dias. Cada pessoa conta uma vez: ao criar o grupo, entrar pelo convite ou abrir o link pessoal.`}>
      <Segmented label="Quem" options={roles} value={role} onChange={(value) => setRole(value as Role)} stretch />

      {total === 0 ? (
        <div className="mt-5 flex flex-col items-center gap-2 rounded-field bg-field px-4 py-8 text-center shadow-soft">
          <Smartphone className="size-6 text-label-tertiary" aria-hidden />
          <p className="text-subhead text-label-secondary">Nenhum acesso registrado neste período.</p>
        </div>
      ) : (
        <>
          <ul className="mt-5 rounded-field bg-field shadow-soft">
            {kinds
              .filter(({ key }) => key !== 'unknown' || byKind(key) > 0)
              .map(({ key, label, icon, tone }) => (
                <ProgressRow key={key} icon={icon} tone={tone} label={label} value={byKind(key)} total={total} />
              ))}
          </ul>
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Sistemas">
            {systems.map(([name, count]) => (
              <li key={name} className="rounded-full bg-fill px-2.5 py-1 text-footnote font-medium">
                {name} <span className="font-normal text-label-secondary tabular-nums">· {number.format(count)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="mt-3 px-1 text-footnote text-label-tertiary">iPads com Safari se identificam como Mac e aparecem como computador.</p>
    </Card>
  )
}

import { useState } from 'react'
import type { DeviceStat } from '@/lib/admin'
import { Meter, Section, Segmented } from './ui'
import { number, percentOf, tones } from './utils'

type Role = 'all' | DeviceStat['role']

const roles: { value: Role; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'organizer', label: 'Organizador' },
  { value: 'participant', label: 'Participante' },
]

const kinds: { key: DeviceStat['device']; label: string; color: string }[] = [
  { key: 'mobile', label: 'Celular', color: tones.blue.color },
  { key: 'desktop', label: 'Computador', color: tones.warm.color },
  { key: 'tablet', label: 'Tablet', color: tones.pink.color },
  { key: 'unknown', label: 'Não identificado', color: tones.gray.color },
]

export function DevicesCard({ devices, days }: { devices: DeviceStat[]; days: number }) {
  const [role, setRole] = useState<Role>('all')
  const rows = role === 'all' ? devices : devices.filter((item) => item.role === role)
  const total = rows.reduce((sum, item) => sum + item.total, 0)
  const byKind = (key: DeviceStat['device']) => rows.filter((item) => item.device === key).reduce((sum, item) => sum + item.total, 0)
  const mobile = percentOf(byKind('mobile'), total)

  const systems = [...rows.reduce((map, item) => map.set(item.os, (map.get(item.os) ?? 0) + item.total), new Map<string, number>())].sort((a, b) => b[1] - a[1])

  return (
    <Section title="Dispositivos" description={`Últimos ${days} dias. Cada pessoa conta uma vez.`}>
      <div data-print-hide>
        <Segmented label="Quem" options={roles} value={role} onChange={(value) => setRole(value as Role)} stretch />
      </div>

      {total === 0 ? (
        <p className="py-6 text-subhead text-label-secondary">Nenhum acesso registrado neste período.</p>
      ) : (
        <>
          <p className="mt-5 font-display text-large-title leading-none font-semibold tracking-tight tabular-nums">
            {mobile}%<span className="ml-1.5 font-sans text-subhead font-medium tracking-normal text-label-secondary">pelo celular</span>
          </p>
          <p className="mt-1 text-footnote text-label-tertiary">{number.format(total)} acessos</p>
          <ul className="mt-5">
            {kinds
              .filter(({ key }) => key !== 'unknown' || byKind(key) > 0)
              .map(({ key, label, color }) => (
                <Meter key={key} label={label} value={byKind(key)} total={total} color={color} />
              ))}
          </ul>
          <p className="mt-5 text-footnote text-label-secondary">
            {systems.map(([name, count], index) => (
              <span key={name}>
                {index > 0 && ' · '}
                {name} <span className="font-semibold text-label tabular-nums">{percentOf(count, total)}%</span>
              </span>
            ))}
          </p>
        </>
      )}

      <p className="mt-3 text-footnote text-label-tertiary">iPads com Safari aparecem como computador.</p>
    </Section>
  )
}

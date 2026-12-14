import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Kind = 'peony' | 'ring' | 'willow' | 'crackle'

interface Spark {
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  hue: number
  sat: number
  light: number
  width: number
  life: number
  decay: number
  drag: number
  gravity: number
  crackle: boolean
}

interface Rocket {
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  targetY: number
  kind: Kind
  hue: number
}

interface Flash {
  x: number
  y: number
  radius: number
  life: number
}

const shows: { delay: number; x: number; y: number; kind: Kind; hue: number }[] = [
  { delay: 0, x: 0.5, y: 0.3, kind: 'peony', hue: 350 },
  { delay: 380, x: 0.24, y: 0.22, kind: 'ring', hue: 210 },
  { delay: 640, x: 0.76, y: 0.26, kind: 'peony', hue: 280 },
  { delay: 1050, x: 0.38, y: 0.38, kind: 'willow', hue: 42 },
  { delay: 1300, x: 0.66, y: 0.16, kind: 'crackle', hue: 25 },
  { delay: 1700, x: 0.5, y: 0.24, kind: 'peony', hue: 190 },
]

interface FireworksProps {
  trigger: number
  hue?: number | null
}

export function Fireworks({ trigger, hue = null }: FireworksProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [active, setActive] = useState(false)
  const hueRef = useRef(hue)
  useEffect(() => {
    hueRef.current = hue
  }, [hue])

  const [launched, setLaunched] = useState(trigger)

  if (trigger !== launched) {
    setLaunched(trigger)
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setActive(true)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!active || !canvas || !ctx) return

    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const width = window.innerWidth
    const height = window.innerHeight
    canvas.width = width * ratio
    canvas.height = height * ratio
    ctx.scale(ratio, ratio)

    const unit = Math.min(width, height) / 100
    const sparks: Spark[] = []
    const rockets: Rocket[] = []
    const flashes: Flash[] = []

    const spark = (x: number, y: number, vx: number, vy: number, options: Partial<Spark>): Spark => ({
      x,
      y,
      px: x,
      py: y,
      vx,
      vy,
      hue: 40,
      sat: 100,
      light: 65,
      width: 1.6,
      life: 1,
      decay: 0.012,
      drag: 0.975,
      gravity: 0.045,
      crackle: false,
      ...options,
    })

    function explode(rocket: Rocket) {
      const { x, y, kind, hue } = rocket
      flashes.push({ x, y, radius: unit * 12, life: 1 })
      const count = kind === 'ring' ? 80 : kind === 'willow' ? 120 : 140
      const power = Math.min(Math.max(unit * 1.1, 4.2), 6.6) * (kind === 'willow' ? 0.8 : 1)

      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2
        const radial = kind === 'ring' ? 1 : Math.cbrt(Math.random())
        const speed = power * radial * (0.85 + Math.random() * 0.3)
        const tint = kind === 'willow' ? 42 : hue + (Math.random() * 30 - 15)
        sparks.push(
          spark(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, {
            hue: tint,
            sat: kind === 'willow' ? 90 : 100,
            light: Math.random() < 0.15 ? 92 : kind === 'willow' ? 62 : 66,
            width: kind === 'willow' ? 1.3 : 1.8,
            decay: kind === 'willow' ? 0.0065 + Math.random() * 0.003 : 0.0105 + Math.random() * 0.006,
            drag: kind === 'willow' ? 0.966 : 0.976,
            gravity: kind === 'willow' ? 0.06 : 0.045,
            crackle: kind === 'crackle' && Math.random() < 0.6,
          }),
        )
      }

      if (kind !== 'willow') {
        for (let i = 0; i < 24; i++) {
          const angle = Math.random() * Math.PI * 2
          const speed = power * 0.35 * Math.random()
          sparks.push(
            spark(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, {
              hue: 45,
              sat: 30,
              light: 95,
              width: 1.2,
              decay: 0.02 + Math.random() * 0.01,
            }),
          )
        }
      }
    }

    function crackle(origin: Spark) {
      for (let i = 0; i < 5; i++) {
        const angle = Math.random() * Math.PI * 2
        const speed = unit * 0.14 * Math.random()
        sparks.push(
          spark(origin.x, origin.y, Math.cos(angle) * speed, Math.sin(angle) * speed, {
            hue: 48,
            sat: 40,
            light: 96,
            width: 1,
            decay: 0.05 + Math.random() * 0.04,
            gravity: 0.02,
          }),
        )
      }
    }

    const timers = shows.map((show) =>
      window.setTimeout(() => {
        const startX = width * (show.x + (Math.random() * 0.08 - 0.04))
        const targetY = height * show.y
        const travel = height - targetY
        rockets.push({
          x: startX,
          y: height + 10,
          px: startX,
          py: height + 10,
          vx: (width * show.x - startX) / 45,
          vy: -Math.sqrt(2 * 0.28 * travel) * 1.02,
          targetY,
          kind: show.kind,
          hue: hueRef.current === null || show.kind === 'willow' ? show.hue : hueRef.current + (Math.random() * 24 - 12),
        })
      }, show.delay),
    )

    let frame = 0
    let last = performance.now()
    const started = last

    function tick(now: number) {
      if (!ctx) return
      const step = Math.min((now - last) / 16.667, 3)
      last = now

      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.28 * step, 0.6)})`
      ctx.fillRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]
        if (!r) continue
        r.px = r.x
        r.py = r.y
        r.vy += 0.28 * step
        r.x += r.vx * step
        r.y += r.vy * step
        ctx.strokeStyle = 'hsla(40, 100%, 80%, 0.75)'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(r.px, r.py)
        ctx.lineTo(r.x, r.y)
        ctx.stroke()
        if (Math.random() < 0.7) {
          sparks.push(
            spark(r.x, r.y, (Math.random() - 0.5) * 0.6, Math.random() * 0.8, {
              hue: 38,
              sat: 90,
              light: 70,
              width: 1,
              decay: 0.045 + Math.random() * 0.03,
            }),
          )
        }
        if (r.vy >= -1.2 || r.y <= r.targetY) {
          rockets.splice(i, 1)
          explode(r)
        }
      }

      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]
        if (!f) continue
        const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius)
        glow.addColorStop(0, `rgba(255, 244, 220, ${0.28 * f.life})`)
        glow.addColorStop(1, 'rgba(255, 244, 220, 0)')
        ctx.fillStyle = glow
        ctx.fillRect(f.x - f.radius, f.y - f.radius, f.radius * 2, f.radius * 2)
        f.life -= 0.12 * step
        if (f.life <= 0) flashes.splice(i, 1)
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        if (!s) continue
        s.px = s.x
        s.py = s.y
        const drag = Math.pow(s.drag, step)
        s.vx *= drag
        s.vy = s.vy * drag + s.gravity * step
        s.x += s.vx * step
        s.y += s.vy * step
        s.life -= s.decay * step
        if (s.life <= 0) {
          if (s.crackle) crackle(s)
          sparks.splice(i, 1)
          continue
        }
        const flicker = s.life < 0.35 ? (Math.random() < 0.5 ? 0.25 : 1) : 1
        const alpha = Math.min(1, s.life * 1.6) * flicker
        const light = s.light + (1 - s.life) * -18
        ctx.strokeStyle = `hsla(${s.hue}, ${s.sat}%, ${light}%, ${alpha})`
        ctx.lineWidth = s.width * (0.6 + s.life * 0.6)
        ctx.beginPath()
        ctx.moveTo(s.px, s.py)
        ctx.lineTo(s.x, s.y)
        ctx.stroke()
      }

      if (rockets.length || sparks.length || flashes.length || now - started < 2000) {
        frame = window.requestAnimationFrame(tick)
      } else {
        ctx.clearRect(0, 0, width, height)
        setActive(false)
      }
    }

    frame = window.requestAnimationFrame(tick)
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      window.cancelAnimationFrame(frame)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [active])

  if (!active) return null

  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50">
      <div className="absolute inset-0 animate-[fireworks-dim_4.2s_var(--ease-standard)_forwards] bg-[#04041a]/12 opacity-0" />
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>,
    document.body,
  )
}

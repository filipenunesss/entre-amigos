import { describe, expect, it } from 'vitest'
import { closestColor, colorDistance, colorName, hue, isLight, matchingPreset, preset, presetIds, similarThreshold } from './colors'

describe('paletas', () => {
  it('não têm cores repetidas nem parecidas demais', () => {
    for (const id of presetIds) {
      const colors = preset(id)
      expect(new Set(colors.map((c) => c.hex)).size).toBe(colors.length)
      for (const [i, a] of colors.entries()) {
        for (const b of colors.slice(i + 1)) {
          expect(colorDistance(a.hex, b.hex), `${id}: ${a.key} x ${b.key}`).toBeGreaterThan(similarThreshold)
        }
      }
    }
  })

  it('reconhece a paleta pronta mesmo com cores próprias junto', () => {
    expect(matchingPreset([...preset('christmas'), { key: null, name: 'Verde-Palmeiras', hex: '#006437' }])).toBe('christmas')
    expect(matchingPreset(preset('rainbow').slice(1))).toBeNull()
  })
})

describe('cores', () => {
  it('traduz cores prontas e mantém o nome das próprias', () => {
    expect(colorName({ key: 'blue', name: null }, 'pt')).toBe('Azul')
    expect(colorName({ key: 'blue', name: null }, 'en')).toBe('Blue')
    expect(colorName({ key: null, name: 'Lilás da Carla' }, 'en')).toBe('Lilás da Carla')
  })

  it('acha a cor mais parecida', () => {
    const result = closestColor('#0b80f8', preset('rainbow'))
    expect(result?.color.key).toBe('blue')
    expect(result?.distance).toBeLessThan(similarThreshold)
  })

  it('escolhe tinta escura para cores claras', () => {
    expect(isLight('#ffcc00')).toBe(true)
    expect(isLight('#ffffff')).toBe(true)
    expect(isLight('#0a84ff')).toBe(false)
    expect(isLight('#1c1c1e')).toBe(false)
  })

  it('calcula o matiz', () => {
    expect(hue('#ff0000')).toBe(0)
    expect(hue('#0000ff')).toBe(240)
    expect(hue('#808080')).toBeNull()
  })
})

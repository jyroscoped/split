import * as THREE from 'three'
import type { LabelContent } from '../engine/label'
import type { Part } from '../engine/types'
import { SUPPLEMENT_BY_ID } from '../engine/checkFormula'

export const FONTS = {
  serif: '"Instrument Serif", Georgia, serif',
  sans: '"Geist Variable", "Helvetica Neue", Arial, sans-serif',
  mono: '"Geist Mono Variable", ui-monospace, monospace',
}

let fontsReady: Promise<unknown> | null = null
export function loadFonts() {
  if (!fontsReady) {
    fontsReady = Promise.all([
      document.fonts.load(`300px ${FONTS.serif}`),
      document.fonts.load(`italic 80px ${FONTS.serif}`),
      document.fonts.load(`800 70px ${FONTS.sans}`),
      document.fonts.load(`400 40px ${FONTS.sans}`),
      document.fonts.load(`400 40px ${FONTS.mono}`),
    ]).catch(() => undefined)
  }
  return fontsReady
}

export function luminance(hex: string) {
  const c = new THREE.Color(hex)
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ')
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y)
      line = w
      y += lh
    } else line = test
  }
  if (line) ctx.fillText(line, x, y)
  return y + lh
}

function tracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  ctx.letterSpacing = `${spacing}px`
  ctx.fillText(text, x, y)
  ctx.letterSpacing = '0px'
}

export const LABEL_W = 4096
export const LABEL_H = 1000
const INK = '#161514'
const MUTED = '#6f6a62'
const PAPER = '#F5F1E9'

/** Draws the full wrap-around label. Front centred at u=0.25, back at u=0.75. */
export function drawLabel(canvas: HTMLCanvasElement, label: LabelContent, parts: Part[], pillColor: string) {
  canvas.width = LABEL_W
  canvas.height = LABEL_H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, LABEL_W, LABEL_H)
  // paper grain
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(60,40,20,${Math.random() * 0.035})`
    ctx.fillRect(Math.random() * LABEL_W, Math.random() * LABEL_H, 2, 2)
  }
  // top and bottom hairlines
  ctx.fillStyle = INK
  ctx.fillRect(0, 34, LABEL_W, 3)
  ctx.fillRect(0, LABEL_H - 37, LABEL_W, 3)

  // ---------- FRONT ----------
  const cx = LABEL_W * 0.25
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = MUTED
  ctx.font = `500 30px ${FONTS.mono}`
  tracked(ctx, 'PERSONAL SUPPLEMENT SYSTEM', cx, 140, 10)

  ctx.fillStyle = INK
  ctx.font = `340px ${FONTS.serif}`
  tracked(ctx, label.front.wordmark, cx + 14, 440, 28)

  // the split bar: one segment per ingredient, width = share of powder weight
  const barW = 880
  const barH = 30
  const bx0 = cx - barW / 2
  const by = 500
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(bx0, by, barW, barH, barH / 2)
  ctx.clip()
  ctx.fillStyle = '#E4DED3'
  ctx.fillRect(bx0, by, barW, barH)
  let x = bx0
  for (const p of parts) {
    const w = p.share * barW
    ctx.fillStyle = SUPPLEMENT_BY_ID[p.id]?.color ?? '#999'
    ctx.fillRect(x, by, w, barH)
    ctx.fillStyle = PAPER
    ctx.fillRect(x + w - 2, by, 4, barH)
    x += w
  }
  ctx.restore()

  // mini two-tone capsule + formula number
  ctx.font = `500 46px ${FONTS.mono}`
  const fw = ctx.measureText(label.front.formula).width
  const iconX = cx - fw / 2 - 70
  ctx.save()
  ctx.translate(iconX, 598)
  ctx.beginPath()
  ctx.roundRect(-38, -16, 76, 32, 16)
  ctx.fillStyle = '#E8E3D9'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = INK
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(0, -16, 38, 32, [0, 16, 16, 0])
  ctx.fillStyle = pillColor
  ctx.fill()
  ctx.stroke()
  ctx.restore()
  ctx.fillStyle = INK
  ctx.textAlign = 'left'
  ctx.fillText(label.front.formula, cx - fw / 2 - 10, 614)
  ctx.textAlign = 'center'

  ctx.font = `italic 92px ${FONTS.serif}`
  ctx.fillText(label.front.madeFor, cx, 740)
  ctx.fillStyle = INK
  ctx.fillRect(cx - 440, 800, 880, 2)
  ctx.font = `500 38px ${FONTS.sans}`
  ctx.fillStyle = MUTED
  tracked(ctx, label.front.count.toUpperCase(), cx, 880, 6)

  // ---------- BACK: Supplement Facts ----------
  const bx = LABEL_W * 0.75
  const L = bx - 410
  const R = bx + 410
  const T = 70
  const B = LABEL_H - 70
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(L, T, R - L, B - T)
  ctx.strokeStyle = INK
  ctx.lineWidth = 6
  ctx.strokeRect(L, T, R - L, B - T)
  const pl = L + 26
  const pr = R - 26
  ctx.fillStyle = INK
  ctx.textAlign = 'left'
  ctx.font = `800 82px ${FONTS.sans}`
  ctx.fillText('Supplement Facts', pl, T + 92)
  ctx.font = `400 34px ${FONTS.sans}`
  ctx.fillText(`Serving Size ${label.servingSize}`, pl, T + 140)
  ctx.fillText('Servings Per Container 30', pl, T + 182)
  ctx.fillRect(pl, T + 200, pr - pl, 16)
  ctx.font = `700 28px ${FONTS.sans}`
  ctx.fillText('Amount Per Serving', pl, T + 248)
  ctx.textAlign = 'right'
  ctx.fillText('% Daily Value', pr, T + 248)
  ctx.fillRect(pl, T + 262, pr - pl, 4)

  const rowsTop = T + 270
  const rowsBottom = B - 92
  const n = Math.max(1, label.facts.length)
  const rowH = Math.min(56, (rowsBottom - rowsTop) / n)
  const fs = Math.max(14, Math.round(rowH * 0.56))
  label.facts.forEach((r, i) => {
    const y = rowsTop + rowH * (i + 1)
    ctx.textAlign = 'left'
    ctx.font = `600 ${fs}px ${FONTS.sans}`
    const nameW = ctx.measureText(r.name).width
    ctx.fillText(r.name, pl, y - rowH * 0.3)
    ctx.font = `400 ${fs}px ${FONTS.sans}`
    const amt = r.amount.length > 22 ? r.amount.replace(/ \(.*\)/, '*') : r.amount
    ctx.fillText(amt, pl + Math.max(nameW + 18, 340), y - rowH * 0.3)
    ctx.textAlign = 'right'
    ctx.font = `700 ${fs}px ${FONTS.sans}`
    ctx.fillText(r.dv, pr, y - rowH * 0.3)
    ctx.fillRect(pl, y - 2, pr - pl, 2)
  })
  if (!label.facts.length) {
    ctx.textAlign = 'left'
    ctx.font = `italic 40px ${FONTS.serif}`
    ctx.fillText('Add an ingredient to fill the panel.', pl, rowsTop + 60)
  }
  ctx.fillRect(pl, rowsBottom + 6, pr - pl, 10)
  ctx.textAlign = 'left'
  ctx.font = `400 25px ${FONTS.sans}`
  const hasFolate = label.facts.some((f) => f.name === 'Folate')
  ctx.fillText(`† Daily Value not established.${hasFolate ? ' *As mcg DFE.' : ''}`, pl, rowsBottom + 52)

  // right column: directions, other ingredients, disclaimer
  const rx = R + 60
  const rw = 380
  ctx.textAlign = 'left'
  ctx.fillStyle = INK
  ctx.font = `700 28px ${FONTS.mono}`
  tracked(ctx, 'DIRECTIONS', rx, 150, 4)
  ctx.font = `400 34px ${FONTS.sans}`
  let y = wrap(ctx, label.directions, rx, 200, rw, 44) + 30
  ctx.font = `700 28px ${FONTS.mono}`
  tracked(ctx, 'OTHER INGREDIENTS', rx, y, 4)
  ctx.font = `400 28px ${FONTS.sans}`
  y = wrap(ctx, 'Hypromellose (vegetable capsule).', rx, y + 44, rw, 38) + 30
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.font = `400 25px ${FONTS.sans}`
  const dTop = y - 34
  y = wrap(ctx, `*${label.disclaimer}`, rx + 18, y + 4, rw - 36, 34)
  ctx.strokeRect(rx, dTop, rw, y - dTop - 4)

  // left column: warnings + storage
  const lx = L - 60 - rw
  y = 150
  if (label.ironWarning) {
    ctx.font = `800 26px ${FONTS.sans}`
    const top = y - 36
    y = wrap(ctx, label.ironWarning, lx + 18, y + 4, rw - 36, 34)
    ctx.lineWidth = 4
    ctx.strokeRect(lx, top, rw, y - top - 4)
    y += 40
  }
  ctx.font = `700 28px ${FONTS.mono}`
  tracked(ctx, 'STORAGE', lx, y, 4)
  ctx.font = `400 28px ${FONTS.sans}`
  y = wrap(ctx, 'Keep tightly closed in a cool, dry place. Keep out of reach of children.', lx, y + 44, rw, 38) + 26
  ctx.font = `400 26px ${FONTS.mono}`
  ctx.fillStyle = MUTED
  y = wrap(ctx, label.front.formula.toUpperCase(), lx, y, rw, 36)
  wrap(ctx, 'Educational tool, not medical advice. Talk to a doctor or pharmacist.', lx, y + 10, rw, 36)
  return canvas
}

/** Imprint printed around the front of the pill cap. */
export function drawImprint(canvas: HTMLCanvasElement, text: string, capColor: string) {
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 1024, 512)
  ctx.fillStyle = luminance(capColor) > 0.45 ? 'rgba(22,21,20,0.88)' : 'rgba(250,248,244,0.92)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 230px ${FONTS.sans}`
  tracked(ctx, text, 512 + 12, 270, 24)
  return canvas
}

let noise: THREE.CanvasTexture | null = null
/** Shared grain used as bump map to make powder read as powder. */
export function powderNoise() {
  if (noise) return noise
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(256, 256)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 110 + Math.random() * 145
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  noise = new THREE.CanvasTexture(c)
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping
  noise.repeat.set(3, 2)
  return noise
}

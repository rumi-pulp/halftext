/**
 * Halftext: turns any image into live ASCII art.
 * Copyright (c) 2026 Halftext. Released under the MIT License.
 * SPDX-License-Identifier: MIT
 */
import * as React from "react"

/* Halftext: turns an image into live ASCII art.
 * Mouse effects, click ripples, a decode intro and looping animations.
 * Self-contained: depends only on React. */

export const HALFTEXT_CHARSETS = {
  standard: " .:-=+*#%@",
  detailed:
    " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: " ░▒▓█",
  dots: " ·•●",
  binary: " 01",
} as const

export type HalftextCharset = keyof typeof HALFTEXT_CHARSETS
export type HalftextFit = "cover" | "contain" | "stretch"
export type HalftextMouseEffect = "spotlight" | "scramble" | "lens" | "none"
export type HalftextAnimation = "none" | "boil" | "rain" | "shimmer" | "wave" | "glitch"
export type HalftextIntro = "none" | "decode"

export type HalftextFormat = "png" | "jpeg" | "webp"

export interface HalftextExportOptions {
  /** Default "png". */
  format?: HalftextFormat
  /** Pixel multiplier over the on-screen size. Default 2. Capped at 8192 px per side. */
  scale?: number
  /**
   * Exact output size in pixels, e.g. 3840 × 2160 for 4K. The art is re-framed to
   * this shape (the image is fitted again with `fit`), keeping the same columns.
   * Overrides `scale`. Capped at 8192 px per side.
   */
  width?: number
  height?: number
  /** Leave out the background (PNG and WebP only). */
  transparent?: boolean
  /** 0 to 1, for JPEG and WebP. Default 0.92. */
  quality?: number
}

export interface HalftextHandle {
  /** Plays the decode intro again. */
  replayIntro: () => void
  /** The current frame as an image, without mouse effects, ripples or the intro. */
  toBlob: (options?: HalftextExportOptions) => Promise<Blob | null>
  /** Shorthand for toBlob({ format: "png" }). */
  toPNG: () => Promise<Blob | null>
  /** The art as a vector SVG document (still image, no animation). */
  toSVG: (options?: { transparent?: boolean }) => string
  /** The art as plain text, one line per row. */
  toText: () => string
  /** The on-screen size in CSS pixels. */
  getSize: () => { width: number; height: number }
}

export interface HalftextProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "color"> {
  /** Image URL. Images from other domains need CORS headers. */
  src?: string
  alt?: string
  /** Characters per row. More means smaller characters and more detail. */
  columns?: number
  fit?: HalftextFit
  /** A preset name, or your own characters from darkest to brightest (start with a space). */
  charset?: HalftextCharset | (string & {})
  contrast?: number
  brightness?: number
  invert?: boolean
  /** "mono" uses `color`; "image" colors each character like the pixel under it. */
  colorMode?: "mono" | "image"
  color?: string
  background?: string
  mouseEffect?: HalftextMouseEffect
  /** Mouse effect radius in px. */
  radius?: number
  /** Clicks send a ring outward. */
  ripple?: boolean
  animation?: HalftextAnimation
  /** Animation speed multiplier. */
  speed?: number
  /** Plays once when the image is loaded and on screen. */
  intro?: HalftextIntro
  ref?: React.Ref<HalftextHandle>
}

interface Settings {
  columns: number
  fit: HalftextFit
  charset: string
  contrast: number
  brightness: number
  invert: boolean
  colorMode: "mono" | "image"
  color: string
  background: string
  mouseEffect: HalftextMouseEffect
  radius: number
  ripple: boolean
  animation: HalftextAnimation
  speed: number
  intro: HalftextIntro
}

const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'
const INTRO_MS = 1800
const RIPPLE_LIFE = 1.3 // seconds
const RIPPLE_SPEED = 520 // px per second
const RIPPLE_WIDTH = 46 // px

/** Cheap repeatable "random" number in 0..1 for a given input. */
const hash = (v: number) => {
  const h = Math.sin(v * 12.9898) * 43758.5453
  return h - Math.floor(h)
}

let charRatio = 0
function getCharRatio() {
  if (!charRatio) {
    const c = document.createElement("canvas").getContext("2d")!
    c.font = "100px " + FONT
    charRatio = c.measureText("M").width / 100 || 0.6
  }
  return charRatio
}

/** Copies an image into a canvas no larger than `max` on its longest side. */
function toCanvas(im: HTMLImageElement, max = 1600) {
  const iw = im.naturalWidth || im.width
  const ih = im.naturalHeight || im.height
  const k = Math.min(1, max / Math.max(iw, ih))
  const c = document.createElement("canvas")
  c.width = Math.max(1, Math.round(iw * k))
  c.height = Math.max(1, Math.round(ih * k))
  const x = c.getContext("2d")!
  x.imageSmoothingQuality = "high"
  x.drawImage(im, 0, 0, c.width, c.height)
  return c
}

/** Does all the work outside React, so prop changes never restart the loop. */
class Engine {
  S: Settings
  private wrap: HTMLDivElement
  private out: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private samp = document.createElement("canvas")
  private sctx = this.samp.getContext("2d", { willReadFrequently: true })!
  private source: HTMLCanvasElement | null = null
  private imgToken = 0
  private pending = false

  private W = 0
  private H = 0
  private dpr = 1
  private cols = 0
  private rows = 0
  private cellW = 0
  private cellH = 0
  private fontSize = 0
  private offY = 0

  private lum = new Float32Array(0)
  private base = new Float32Array(0)
  private rgb = new Uint8ClampedArray(0)
  private alpha = new Uint8Array(0)
  private colorStr: string[] = []

  private mouse = { x: 0, y: 0, tx: 0, ty: 0, inside: false, s: 0 }
  private ripples: { x: number; y: number; t0: number }[] = []
  private introStart = -1e9
  private introPlayed = false
  private raf = 0
  private visible = false
  private reduced = false
  private ro: ResizeObserver
  private io: IntersectionObserver
  private mq: MediaQueryList

  constructor(wrap: HTMLDivElement, out: HTMLCanvasElement, settings: Settings) {
    this.wrap = wrap
    this.out = out
    this.S = settings
    this.ctx = out.getContext("2d")!
    this.ro = new ResizeObserver(() => this.layout())
    this.ro.observe(wrap)
    // Listen on window so effects still work with layers on top.
    window.addEventListener("pointermove", this.onMove, { passive: true })
    window.addEventListener("pointerdown", this.onDown, { passive: true })
    document.documentElement.addEventListener("pointerleave", this.onLeave)
    window.addEventListener("blur", this.onLeave)
    this.io = new IntersectionObserver((entries) => {
      this.visible = entries[entries.length - 1].isIntersecting
      if (this.visible) {
        this.maybeIntro()
        this.requestRender()
      }
    })
    this.io.observe(wrap)
    this.mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    this.reduced = this.mq.matches
    this.mq.addEventListener("change", this.onMotionPref)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.io.disconnect()
    window.removeEventListener("pointermove", this.onMove)
    window.removeEventListener("pointerdown", this.onDown)
    document.documentElement.removeEventListener("pointerleave", this.onLeave)
    window.removeEventListener("blur", this.onLeave)
    this.mq.removeEventListener("change", this.onMotionPref)
  }

  update(next: Settings) {
    const prev = this.S
    this.S = next
    if (prev.intro !== next.intro && next.intro !== "none") this.replayIntro()
    if (!this.W) return // layout() will pick the settings up
    if (prev.columns !== next.columns) this.layout()
    else if (prev.fit !== next.fit) this.sample()
    else if (
      prev.contrast !== next.contrast ||
      prev.brightness !== next.brightness ||
      prev.invert !== next.invert
    )
      this.tone()
    else this.requestRender()
  }

  setImage(src?: string) {
    const token = ++this.imgToken
    this.introPlayed = false
    if (!src) {
      this.pending = false
      this.source = null
      this.sample()
      this.maybeIntro()
      return
    }
    this.pending = true
    const im = new Image()
    im.crossOrigin = "anonymous" // needed to read pixels from another domain
    im.decoding = "async"
    im.onload = () => {
      if (token !== this.imgToken) return
      this.pending = false
      this.source = toCanvas(im)
      this.sample()
      this.maybeIntro()
    }
    im.onerror = () => {
      if (token !== this.imgToken) return
      console.warn("[Halftext] Could not load image:", src)
      this.pending = false
      this.source = null
      this.sample()
    }
    im.src = src
  }

  replayIntro() {
    this.introPlayed = false
    this.maybeIntro()
  }

  getSize() {
    return { width: this.W, height: this.H }
  }

  toBlob({
    format = "png",
    scale = 2,
    width,
    height,
    transparent = false,
    quality = 0.92,
  }: HalftextExportOptions = {}) {
    if (!this.W) return Promise.resolve(null)
    const c = document.createElement("canvas")
    const target = (k: number) => ({
      ctx: c.getContext("2d")!,
      scale: k,
      transparent: transparent && format !== "jpeg", // JPEG has no transparency
      clean: true,
    })
    if (width && height) {
      // Exact frame: lay the grid out again at the target's shape, draw, then restore.
      c.width = Math.max(1, Math.min(8192, Math.round(width)))
      c.height = Math.max(1, Math.min(8192, Math.round(height)))
      const w = this.W // same logical width keeps characters the same size relative to the width
      const h = (w * c.height) / c.width
      this.withFrame(w, h, () => this.draw(performance.now(), target(c.width / w)))
    } else {
      const k = Math.max(0.1, Math.min(scale, 8192 / Math.max(this.W, this.H)))
      c.width = Math.round(this.W * k)
      c.height = Math.round(this.H * k)
      this.draw(performance.now(), target(k))
    }
    return new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/" + format, quality))
  }

  /** Runs `fn` with the grid laid out for a w × h frame, then puts the on-screen grid back. */
  private withFrame(w: number, h: number, fn: () => void) {
    const saved = {
      W: this.W, H: this.H, cols: this.cols, rows: this.rows, cellW: this.cellW,
      cellH: this.cellH, fontSize: this.fontSize, offY: this.offY, lum: this.lum,
      base: this.base, rgb: this.rgb, alpha: this.alpha, colorStr: this.colorStr,
    }
    this.W = w
    this.H = h
    this.grid()
    try {
      fn()
    } finally {
      Object.assign(this, saved)
    }
  }

  toSVG({ transparent = false }: { transparent?: boolean } = {}) {
    const { cols, rows, cellW, cellH, offY, base, alpha, colorStr, S } = this
    const cs = this.chars()
    const n = cs.length
    const num = (v: number) => String(Math.round(v * 100) / 100)
    const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    const mono = S.colorMode === "mono"
    const lines: string[] = []
    for (let y = 0; y < rows; y++) {
      // Runs of visible characters that share a color, each glyph placed exactly.
      let run = "", xs: string[] = [], runColor = ""
      const parts: string[] = []
      const flush = () => {
        if (!run) return
        const fill = mono ? "" : ` fill="${runColor}"`
        parts.push(`<tspan x="${xs.join(" ")}"${fill}>${esc(run)}</tspan>`)
        run = ""
        xs = []
      }
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x
        const ch = alpha[i] ? cs[Math.min(n - 1, ((base[i] * n) / 256) | 0)] : " "
        if (ch === " ") {
          flush()
          continue
        }
        const c = mono ? "" : colorStr[i]
        if (c !== runColor) flush()
        runColor = c
        run += ch
        xs.push(num(x * cellW))
      }
      flush()
      if (parts.length) lines.push(`<text y="${num(offY + y * cellH)}">${parts.join("")}</text>`)
    }
    const W = num(this.W), H = num(this.H)
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
      transparent ? "" : `<rect width="100%" height="100%" fill="${esc(S.background)}"/>`,
      `<g font-family='${FONT}' font-size="${num(this.fontSize)}" dominant-baseline="text-before-edge"${mono ? ` fill="${esc(S.color)}"` : ""}>`,
      ...lines,
      "</g>",
      "</svg>",
    ].join("\n")
  }

  toText() {
    const cs = this.chars()
    const n = cs.length
    const lines: string[] = []
    for (let y = 0; y < this.rows; y++) {
      let s = ""
      for (let x = 0; x < this.cols; x++) {
        const i = y * this.cols + x
        s += this.alpha[i] ? cs[Math.min(n - 1, ((this.base[i] * n) / 256) | 0)] : " "
      }
      lines.push(s.replace(/\s+$/, ""))
    }
    return lines.join("\n")
  }

  /** Plays the decode intro once the image is loaded and on screen. */
  private maybeIntro() {
    if (this.reduced || this.S.intro === "none") return
    if (!this.visible || this.pending || this.introPlayed) return
    this.introPlayed = true
    this.introStart = performance.now()
    this.requestRender()
  }

  private onMotionPref = () => {
    this.reduced = this.mq.matches
    this.requestRender()
  }

  private onMove = (e: PointerEvent) => {
    const r = this.wrap.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height
    if (!inside && !this.mouse.inside) return
    if (inside && !this.mouse.inside && this.mouse.s === 0) {
      this.mouse.x = x
      this.mouse.y = y
    }
    this.mouse.tx = x
    this.mouse.ty = y
    this.mouse.inside = inside
    this.requestRender()
  }

  private onDown = (e: PointerEvent) => {
    if (!this.S.ripple) return
    const r = this.wrap.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    if (x < 0 || y < 0 || x > r.width || y > r.height) return
    this.ripples.push({ x, y, t0: performance.now() })
    if (this.ripples.length > 6) this.ripples.shift()
    this.requestRender()
  }

  private onLeave = () => {
    if (!this.mouse.inside) return
    this.mouse.inside = false
    this.requestRender()
  }

  private chars() {
    const c = this.S.charset
    const s = c in HALFTEXT_CHARSETS ? HALFTEXT_CHARSETS[c as HalftextCharset] : c
    return s && s.length ? s : " @"
  }

  private layout() {
    this.W = Math.max(1, this.wrap.clientWidth)
    this.H = Math.max(1, this.wrap.clientHeight)
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.out.width = Math.round(this.W * this.dpr)
    this.out.height = Math.round(this.H * this.dpr)
    this.grid()
  }

  /** Works out the character grid for the current W × H, then samples the image into it. */
  private grid() {
    this.cols = Math.max(4, Math.round(this.S.columns))
    this.cellW = this.W / this.cols
    this.fontSize = this.cellW / getCharRatio()
    this.cellH = this.fontSize
    this.rows = Math.max(1, Math.floor(this.H / this.cellH))
    this.offY = (this.H - this.rows * this.cellH) / 2
    this.sample()
  }

  private sample() {
    if (!this.W) return
    const { cols, rows, W } = this
    const src = this.source
    this.samp.width = cols
    this.samp.height = rows
    const sctx = this.sctx
    sctx.clearRect(0, 0, cols, rows)

    if (src) {
      const gridH = rows * this.cellH
      let dx = 0, dy = 0, dw = W, dh = gridH
      if (this.S.fit !== "stretch") {
        const k =
          this.S.fit === "cover"
            ? Math.max(W / src.width, gridH / src.height)
            : Math.min(W / src.width, gridH / src.height)
        dw = src.width * k
        dh = src.height * k
        dx = (W - dw) / 2
        dy = (gridH - dh) / 2
      }
      const kx = cols / W
      const ky = rows / gridH
      sctx.imageSmoothingEnabled = true
      sctx.imageSmoothingQuality = "high"
      sctx.drawImage(src, dx * kx, dy * ky, dw * kx, dh * ky)
    }

    let d: Uint8ClampedArray
    try {
      d = sctx.getImageData(0, 0, cols, rows).data
    } catch {
      console.warn("[Halftext] The image host blocks pixel access (CORS).")
      this.source = null
      this.sample()
      return
    }

    const n = cols * rows
    this.lum = new Float32Array(n)
    this.base = new Float32Array(n)
    this.rgb = new Uint8ClampedArray(n * 3)
    this.alpha = new Uint8Array(n)
    this.colorStr = new Array(n)
    for (let i = 0; i < n; i++) {
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], a = d[i * 4 + 3]
      this.lum[i] = 0.299 * r + 0.587 * g + 0.114 * b
      this.rgb[i * 3] = r
      this.rgb[i * 3 + 1] = g
      this.rgb[i * 3 + 2] = b
      this.alpha[i] = a > 96 ? 1 : 0
      this.colorStr[i] = `rgb(${r},${g},${b})`
    }
    this.tone()
  }

  /** Applies brightness, contrast and invert to the brightness grid. */
  private tone() {
    const { brightness, contrast, invert } = this.S
    const n = this.cols * this.rows
    for (let i = 0; i < n; i++) {
      let v = (this.lum[i] + brightness - 128) * contrast + 128
      if (invert) v = 255 - v
      this.base[i] = v < 0 ? 0 : v > 255 ? 255 : v
    }
    this.requestRender()
  }

  private requestRender() {
    if (!this.raf) this.raf = requestAnimationFrame(this.tick)
  }

  private anim(): HalftextAnimation {
    return this.reduced ? "none" : this.S.animation
  }

  private introOn() {
    return this.introPlayed && this.S.intro !== "none"
  }

  private animating(t: number) {
    if (!this.visible) return false
    if (this.anim() !== "none" || this.ripples.length) return true
    if (this.introOn() && t - this.introStart < INTRO_MS) return true
    const m = this.mouse
    if (this.S.mouseEffect === "none") return false
    if (this.S.mouseEffect === "scramble" && m.inside) return true
    return (
      m.s > 0 ||
      (m.inside &&
        (Math.abs(m.tx - m.x) > 0.5 || Math.abs(m.ty - m.y) > 0.5 || m.s < 0.998))
    )
  }

  private tick = (t: number) => {
    this.raf = 0
    const m = this.mouse
    m.x += (m.tx - m.x) * 0.3
    m.y += (m.ty - m.y) * 0.3
    m.s += ((m.inside ? 1 : 0) - m.s) * 0.12
    if (m.s < 0.002) m.s = 0
    const rp = this.ripples
    while (rp.length && (t - rp[0].t0) / 1000 > RIPPLE_LIFE) rp.shift()
    this.draw(t)
    if (this.animating(t)) this.raf = requestAnimationFrame(this.tick)
  }

  private draw(
    t: number,
    target?: { ctx: CanvasRenderingContext2D; scale: number; transparent?: boolean; clean?: boolean }
  ) {
    if (!this.W) return
    const { cols, rows, cellW, cellH, offY, base, alpha, rgb, colorStr, S } = this
    const ctx = target?.ctx ?? this.ctx
    const clean = !!target?.clean // exports leave out mouse effects, ripples and the intro
    const cs = this.chars()
    const n = cs.length
    const scale = target?.scale ?? this.dpr
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, this.W, this.H)
    if (!target?.transparent) {
      ctx.fillStyle = S.background
      ctx.fillRect(0, 0, this.W, this.H)
    }
    ctx.font = `${this.fontSize}px ${FONT}`
    ctx.textBaseline = "top"
    const mono = S.colorMode === "mono"
    if (mono) ctx.fillStyle = S.color
    let lastColor = ""

    const m = this.mouse
    const R = S.radius
    const R2 = R * R
    const fx: HalftextMouseEffect = !clean && m.s > 0 ? S.mouseEffect : "none"
    const an = this.anim()
    const tt = t * 0.001 * S.speed

    // Glitch: a few rows jump sideways for a moment.
    let glitch: Map<number, number> | null = null
    if (an === "glitch") {
      glitch = new Map()
      const step = Math.floor(tt * 12)
      for (let k = 0; k < 4; k++) {
        const fr = hash(step + k * 6.0221)
        if (fr > 0.55) {
          const y0 = Math.floor(fr * 9973) % rows
          const len = 1 + (Math.floor(fr * 131) % 4)
          const shift = Math.round((fr - 0.775) * 40)
          for (let y = y0; y < Math.min(rows, y0 + len); y++) glitch.set(y, shift)
        }
      }
    }

    // Intro progress, 0 to 1.
    const introP = !clean && this.introOn()
      ? Math.min(1, Math.max(0, (t - this.introStart) / INTRO_MS))
      : 1

    // Live ripples: ring radius and strength.
    const rp: { x: number; y: number; r: number; s: number }[] = []
    for (const r of clean ? [] : this.ripples) {
      const age = Math.max(0, (t - r.t0) / 1000)
      const s = 1 - age / RIPPLE_LIFE
      if (s > 0) rp.push({ x: r.x, y: r.y, r: age * RIPPLE_SPEED, s })
    }

    // Rain: each column has its own falling head, speed and trail length.
    let rainHead: Float32Array | null = null
    let rainTrail: Float32Array | null = null
    if (an === "rain") {
      rainHead = new Float32Array(cols)
      rainTrail = new Float32Array(cols)
      for (let x = 0; x < cols; x++) {
        const h1 = hash(x * 1.31 + 0.7)
        const trail = 6 + hash(x * 2.17 + 1.3) * 14
        const period = rows + trail + hash(x * 3.7 + 2.1) * rows * 0.8
        rainHead[x] = (tt * (5 + h1 * 9) + h1 * period) % period
        rainTrail[x] = trail
      }
    }
    const boilStep = Math.floor(tt * 8)

    for (let y = 0; y < rows; y++) {
      const py = offY + y * cellH
      const cy = py + cellH / 2
      const rowShift = glitch ? glitch.get(y) || 0 : 0
      const waveShift = an === "wave" ? Math.round(Math.sin(y * 0.18 + tt * 2.2) * 2.5) : 0
      for (let x = 0; x < cols; x++) {
        const px = x * cellW
        let sx = x + waveShift + rowShift
        let sy = y
        let extra = 0
        let scramble = false

        if (fx !== "none") {
          const dx = px + cellW / 2 - m.x
          const dy = cy - m.y
          const d2 = dx * dx + dy * dy
          if (d2 < R2) {
            const f = 1 - Math.sqrt(d2) / R
            const e = f * f * (3 - 2 * f) * m.s
            if (fx === "spotlight") extra = e * 170
            else if (fx === "scramble") scramble = Math.random() < e * 0.85
            else if (fx === "lens") {
              const k = e * 0.55
              sx = Math.round(x - (dx / cellW) * k)
              sy = Math.round(y - (dy / cellH) * k)
            }
          }
        }
        for (let k = 0; k < rp.length; k++) {
          const r = rp[k]
          const dx = px + cellW / 2 - r.x
          const dy = cy - r.y
          const d = Math.sqrt(dx * dx + dy * dy) || 1
          const band = 1 - Math.abs(d - r.r) / RIPPLE_WIDTH
          if (band > 0) {
            const e = band * band * r.s
            extra += e * 150
            sx -= Math.round((dx / d) * e * 2)
            sy -= Math.round((dy / d) * e * 2)
          }
        }
        if (rainHead && rainTrail) {
          const d = rainHead[x] - y
          if (d >= 0 && d < rainTrail[x]) {
            const k = 1 - d / rainTrail[x]
            extra += k * k * 200
            if (d < 1) scramble = true // flickering head
          }
        }
        if (introP < 1) {
          // Each cell settles at its own moment, with a slight top-to-bottom bias.
          const settle = hash(y * cols + x + 0.31) * 0.75 + (y / rows) * 0.25
          if (introP < settle - 0.22) continue // not appeared yet
          if (introP < settle) scramble = true // still noise
        }
        if (sx < 0) sx = 0
        else if (sx >= cols) sx = cols - 1
        if (sy < 0) sy = 0
        else if (sy >= rows) sy = rows - 1
        const i = sy * cols + sx
        if (!alpha[i] && !scramble) continue

        let l = base[i] + extra
        if (an === "shimmer") l += Math.sin(x * 0.35 + y * 0.22 - tt * 4) * 26
        else if (an === "boil") l += (hash(i * 0.618 + boilStep * 1.7) - 0.5) * (512 / n)
        let ch: string
        if (scramble && n > 1) ch = cs[1 + ((Math.random() * (n - 1)) | 0)]
        else ch = cs[l <= 0 ? 0 : l >= 255 ? n - 1 : ((l * n) / 256) | 0]
        if (ch === " ") continue

        if (!mono) {
          let c = colorStr[i]
          if (extra > 1) {
            // effects also lift the color toward white
            const k = Math.min(1, extra / 255)
            const j = i * 3
            c = `rgb(${(rgb[j] + (255 - rgb[j]) * k) | 0},${(rgb[j + 1] + (255 - rgb[j + 1]) * k) | 0},${(rgb[j + 2] + (255 - rgb[j + 2]) * k) | 0})`
          }
          if (c !== lastColor) {
            ctx.fillStyle = c
            lastColor = c
          }
        }
        ctx.fillText(ch, px, py)
      }
    }
  }
}

export function Halftext({
  src,
  alt,
  columns = 120,
  fit = "cover",
  charset = "standard",
  contrast = 1.2,
  brightness = 0,
  invert = false,
  colorMode = "mono",
  color = "#7cf29a",
  background = "#0b0b0c",
  mouseEffect = "spotlight",
  radius = 140,
  ripple = true,
  animation = "none",
  speed = 1,
  intro = "decode",
  ref,
  style,
  ...rest
}: HalftextProps) {
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const engineRef = React.useRef<Engine | null>(null)

  const settings: Settings = {
    columns, fit, charset, contrast, brightness, invert, colorMode, color,
    background, mouseEffect, radius, ripple, animation, speed, intro,
  }
  // Created once; later settings arrive through update() below.
  React.useEffect(() => {
    const engine = new Engine(wrapRef.current!, canvasRef.current!, settings)
    engineRef.current = engine
    return () => {
      engine.destroy()
      engineRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useEffect(() => {
    engineRef.current?.setImage(src)
  }, [src])

  React.useEffect(() => {
    engineRef.current?.update(settings)
  })

  React.useImperativeHandle(
    ref,
    () => ({
      replayIntro: () => engineRef.current?.replayIntro(),
      toBlob: (o) => engineRef.current?.toBlob(o) ?? Promise.resolve(null),
      toPNG: () => engineRef.current?.toBlob({ format: "png" }) ?? Promise.resolve(null),
      toSVG: (o) => engineRef.current?.toSVG(o) ?? "",
      toText: () => engineRef.current?.toText() ?? "",
      getSize: () => engineRef.current?.getSize() ?? { width: 0, height: 0 },
    }),
    []
  )

  return (
    <div
      ref={wrapRef}
      data-slot="halftext"
      // `contain: paint` anchors and clips the canvas without forcing a
      // position, so layout classes like `absolute inset-0` keep working.
      style={{ contain: "paint", background, ...style }}
      {...rest}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt || "ASCII art"}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
      />
    </div>
  )
}

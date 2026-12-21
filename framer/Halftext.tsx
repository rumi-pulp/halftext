/**
 * Halftext: turns any image into live ASCII art.
 * Copyright (c) 2026 Halftext. Released under the MIT License.
 * SPDX-License-Identifier: MIT
 */
import * as React from "react"
import { useEffect, useRef } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// Halftext: turns an image into live ASCII art, with mouse effects and animation.

const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'

const PRESETS: Record<string, string> = {
    standard: " .:-=+*#%@",
    detailed:
        " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    blocks: " ░▒▓█",
    dots: " ·•●",
    binary: " 01",
}

type Fit = "cover" | "contain" | "stretch"
type Effect = "spotlight" | "scramble" | "lens" | "none"
type Anim = "none" | "boil" | "rain" | "shimmer" | "wave" | "glitch"
type Intro = "none" | "decode"

interface Settings {
    columns: number
    fit: Fit
    charSet: string
    customChars: string
    contrast: number
    brightness: number
    invert: boolean
    colorMode: "mono" | "image"
    color: string
    background: string
    mouseEffect: Effect
    radius: number
    animation: Anim
    speed: number
    intro: Intro
    ripple: boolean
}

// Props as Framer passes them: related settings arrive grouped, like the panel shows them.
interface Props {
    image?: { src?: string; srcSet?: string; alt?: string }
    fit?: Fit
    characters?: { set?: string; custom?: string; detail?: number }
    tone?: { contrast?: number; brightness?: number; invert?: boolean }
    color?: { mode?: "mono" | "image"; text?: string; background?: string }
    motion?: { intro?: Intro; mouse?: Effect; radius?: number; ripple?: boolean; animation?: Anim; speed?: number }
    style?: React.CSSProperties
}

const DEFAULTS: Settings = {
    columns: 120,
    fit: "cover",
    charSet: "standard",
    customChars: " .oO0@",
    contrast: 1.2,
    brightness: 0,
    invert: false,
    colorMode: "mono",
    color: "#7CF29A",
    background: "#0B0B0C",
    mouseEffect: "spotlight",
    radius: 140,
    animation: "none",
    speed: 1,
    intro: "decode",
    ripple: true,
}

/** Flattens the grouped props; anything missing falls back to its default. */
function settingsFrom(p: Props): Settings {
    const pick = <T,>(v: T | undefined | null, d: T): T => (v === undefined || v === null ? d : v)
    const c = p.characters || {}
    const t = p.tone || {}
    const col = p.color || {}
    const m = p.motion || {}
    const D = DEFAULTS
    return {
        fit: pick(p.fit, D.fit),
        charSet: pick(c.set, D.charSet),
        customChars: pick(c.custom, D.customChars),
        columns: pick(c.detail, D.columns),
        contrast: pick(t.contrast, D.contrast),
        brightness: pick(t.brightness, D.brightness),
        invert: pick(t.invert, D.invert),
        colorMode: pick(col.mode, D.colorMode),
        color: pick(col.text, D.color),
        background: pick(col.background, D.background),
        mouseEffect: pick(m.mouse, D.mouseEffect),
        radius: pick(m.radius, D.radius),
        animation: pick(m.animation, D.animation),
        speed: pick(m.speed, D.speed),
        intro: pick(m.intro, D.intro),
        ripple: pick(m.ripple, D.ripple),
    }
}

/**
 * Framer's docs don't say whether `hidden` inside a group receives the group's
 * values or the whole props, so read the group either way.
 */
const group = (p: any, key: string) => (p && p[key] && typeof p[key] === "object" ? p[key] : p || {})

/** Cheap repeatable "random" number in 0..1 for a given input. */
const hash = (v: number) => {
    const h = Math.sin(v * 12.9898) * 43758.5453
    return h - Math.floor(h)
}

const INTRO_MS = 1800 // decode intro length
const RIPPLE_LIFE = 1.3 // seconds
const RIPPLE_SPEED = 520 // px per second
const RIPPLE_WIDTH = 46 // px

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

/** Placeholder artwork shown until an image is chosen. */
function placeholder() {
    const c = document.createElement("canvas")
    c.width = 1200
    c.height = 800
    const x = c.getContext("2d")!
    const g = x.createLinearGradient(0, 0, 1200, 800)
    g.addColorStop(0, "#0a1030")
    g.addColorStop(1, "#2a0a3a")
    x.fillStyle = g
    x.fillRect(0, 0, 1200, 800)
    let r = x.createRadialGradient(600, 400, 50, 600, 400, 520)
    r.addColorStop(0, "rgba(255,140,60,.35)")
    r.addColorStop(1, "rgba(255,140,60,0)")
    x.fillStyle = r
    x.fillRect(0, 0, 1200, 800)
    const ring = (from: number, to: number, color: string) => {
        x.save()
        x.translate(600, 410)
        x.rotate(-0.35)
        x.scale(1, 0.28)
        x.lineWidth = 26
        x.strokeStyle = color
        x.beginPath()
        x.arc(0, 0, 330, from, to)
        x.stroke()
        x.restore()
    }
    ring(Math.PI, Math.PI * 2, "rgba(120,200,255,.55)")
    r = x.createRadialGradient(520, 300, 20, 600, 400, 230)
    r.addColorStop(0, "#fff4d6")
    r.addColorStop(0.35, "#ff9a3c")
    r.addColorStop(0.8, "#7a1f4a")
    r.addColorStop(1, "#1a0820")
    x.fillStyle = r
    x.beginPath()
    x.arc(600, 400, 230, 0, Math.PI * 2)
    x.fill()
    ring(0, Math.PI, "rgba(160,220,255,.9)")
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 160; i++) {
        x.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.7})`
        const s = rnd() * 3 + 1
        x.fillRect(rnd() * 1200, rnd() * 800, s, s)
    }
    return c
}

/** Does all the work outside React, so prop changes never restart the loop. */
class Engine {
    S: Settings = { ...DEFAULTS }
    private ctx: CanvasRenderingContext2D
    private samp = document.createElement("canvas")
    private sctx = this.samp.getContext("2d", { willReadFrequently: true })!
    private source: HTMLCanvasElement | null = null
    private fallback: HTMLCanvasElement | null = null
    private imgToken = 0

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
    private pending = false // an image is still loading
    private raf = 0
    private visible = true
    private reduced = false
    private ro: ResizeObserver
    private io: IntersectionObserver | null = null
    private mq: MediaQueryList | null = null

    constructor(
        private wrap: HTMLDivElement,
        private out: HTMLCanvasElement,
        private live: boolean // false on the Framer canvas: draw once, no motion
    ) {
        this.ctx = out.getContext("2d")!
        this.ro = new ResizeObserver(() => this.layout())
        this.ro.observe(wrap)
        if (live) {
            this.visible = false // until the IntersectionObserver reports in
            // Listen on window so the effect still works with layers on top.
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
            this.mq.addEventListener?.("change", this.onMotionPref)
        }
    }

    destroy() {
        cancelAnimationFrame(this.raf)
        this.ro.disconnect()
        this.io?.disconnect()
        window.removeEventListener("pointermove", this.onMove)
        window.removeEventListener("pointerdown", this.onDown)
        document.documentElement.removeEventListener("pointerleave", this.onLeave)
        window.removeEventListener("blur", this.onLeave)
        this.mq?.removeEventListener?.("change", this.onMotionPref)
    }

    update(next: Settings) {
        const prev = this.S
        this.S = next
        if (prev.intro !== next.intro && next.intro !== "none") {
            this.introPlayed = false
            this.maybeIntro()
        }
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
            this.maybeIntro()
        }
        im.src = src
    }

    private onMotionPref = () => {
        this.reduced = !!this.mq?.matches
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

    /** Plays the decode intro once the image is loaded and on screen. */
    private maybeIntro() {
        if (!this.live || this.reduced || this.S.intro === "none") return
        if (!this.visible || this.pending || this.introPlayed) return
        this.introPlayed = true
        this.introStart = performance.now()
        this.requestRender()
    }

    private onLeave = () => {
        if (!this.mouse.inside) return
        this.mouse.inside = false
        this.requestRender()
    }

    private chars() {
        const s =
            this.S.charSet === "custom"
                ? this.S.customChars
                : PRESETS[this.S.charSet] || PRESETS.standard
        return s && s.length ? s : " @"
    }

    private layout() {
        const rect = this.wrap.getBoundingClientRect()
        // getBoundingClientRect includes the Framer canvas zoom; clientWidth does not.
        this.W = Math.max(1, this.wrap.clientWidth || rect.width)
        this.H = Math.max(1, this.wrap.clientHeight || rect.height)
        const zoom = rect.width / this.W || 1
        this.dpr = Math.min((window.devicePixelRatio || 1) * zoom, 3)
        this.out.width = Math.round(this.W * this.dpr)
        this.out.height = Math.round(this.H * this.dpr)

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
        const src = this.source || (this.pending ? null : (this.fallback ||= placeholder()))
        this.samp.width = cols
        this.samp.height = rows
        const sctx = this.sctx
        sctx.clearRect(0, 0, cols, rows)

        const gridH = rows * this.cellH
        const iw = src ? src.width : 1
        const ih = src ? src.height : 1
        let dx = 0, dy = 0, dw = W, dh = gridH
        if (this.S.fit !== "stretch") {
            const k =
                this.S.fit === "cover"
                    ? Math.max(W / iw, gridH / ih)
                    : Math.min(W / iw, gridH / ih)
            dw = iw * k
            dh = ih * k
            dx = (W - dw) / 2
            dy = (gridH - dh) / 2
        }
        const kx = cols / W
        const ky = rows / gridH
        sctx.imageSmoothingEnabled = true
        sctx.imageSmoothingQuality = "high"
        if (src) sctx.drawImage(src, dx * kx, dy * ky, dw * kx, dh * ky)

        let d: Uint8ClampedArray
        try {
            d = sctx.getImageData(0, 0, cols, rows).data
        } catch {
            // The image's server does not allow reading its pixels (CORS).
            console.warn("[Halftext] The image host blocks pixel access; showing the placeholder.")
            this.source = null
            if (src !== this.fallback) this.sample()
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

    private anim(): Anim {
        return this.live && !this.reduced ? this.S.animation : "none"
    }

    private introOn() {
        return this.live && this.introPlayed && this.S.intro !== "none"
    }

    private animating(t: number) {
        if (!this.live || !this.visible) return false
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

    private draw(t: number) {
        if (!this.W) return
        const { ctx, cols, rows, cellW, cellH, offY, base, alpha, rgb, colorStr, S } = this
        const cs = this.chars()
        const n = cs.length
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
        ctx.clearRect(0, 0, this.W, this.H)
        ctx.fillStyle = S.background
        ctx.fillRect(0, 0, this.W, this.H)
        ctx.font = `${this.fontSize}px ${FONT}`
        ctx.textBaseline = "top"
        const mono = S.colorMode === "mono"
        if (mono) ctx.fillStyle = S.color
        let lastColor = ""

        const m = this.mouse
        const R = S.radius
        const R2 = R * R
        const fx: Effect = this.live && m.s > 0 ? S.mouseEffect : "none"
        const an = this.anim()
        const tt = t * 0.001 * S.speed

        // Glitch: a few rows jump sideways for a moment.
        let glitch: Map<number, number> | null = null
        if (an === "glitch") {
            glitch = new Map()
            const step = Math.floor(tt * 12)
            for (let k = 0; k < 4; k++) {
                const h = Math.sin(step * 12.9898 + k * 78.233) * 43758.5453
                const fr = h - Math.floor(h)
                if (fr > 0.55) {
                    const y0 = Math.floor(fr * 9973) % rows
                    const len = 1 + (Math.floor(fr * 131) % 4)
                    const shift = Math.round((fr - 0.775) * 40)
                    for (let y = y0; y < Math.min(rows, y0 + len); y++) glitch.set(y, shift)
                }
            }
        }

        // Intro progress, 0 to 1.
        const introP = this.introOn()
            ? Math.min(1, Math.max(0, (t - this.introStart) / INTRO_MS))
            : 1

        // Live ripples: ring radius and strength.
        const rp: { x: number; y: number; r: number; s: number }[] = []
        for (const r of this.ripples) {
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
                        // the spotlight also lifts the color toward white
                        const k = extra / 255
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

/**
 * Halftext
 *
 * @framerIntrinsicWidth 800
 * @framerIntrinsicHeight 500
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight any-prefer-fixed
 */
export default function Halftext(props: Props) {
    const wrapRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const engineRef = useRef<Engine | null>(null)
    const settings = settingsFrom(props)
    const src = props.image?.src

    useEffect(() => {
        const live = RenderTarget.current() !== RenderTarget.canvas
        const engine = new Engine(wrapRef.current!, canvasRef.current!, live)
        engine.S = settingsFrom(props)
        engineRef.current = engine
        return () => {
            engine.destroy()
            engineRef.current = null
        }
    }, [])

    useEffect(() => {
        engineRef.current?.setImage(src)
    }, [src])

    useEffect(() => {
        engineRef.current?.update(settings)
    })

    return (
        <div
            ref={wrapRef}
            style={{
                ...props.style,
                position: "relative",
                overflow: "hidden",
                width: "100%",
                height: "100%",
                background: settings.background,
            }}
        >
            <canvas
                ref={canvasRef}
                role="img"
                aria-label={props.image?.alt || "ASCII art"}
                style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    display: "block",
                }}
            />
        </div>
    )
}

Halftext.displayName = "Halftext"

// The panel mirrors the demo: image and fit up top, then one group per topic.
addPropertyControls(Halftext, {
    image: {
        type: ControlType.ResponsiveImage,
        title: "Image",
    },
    fit: {
        type: ControlType.Enum,
        title: "Fit",
        options: ["cover", "contain", "stretch"],
        optionTitles: ["Cover", "Contain", "Stretch"],
        displaySegmentedControl: true,
        defaultValue: DEFAULTS.fit,
    },
    characters: {
        type: ControlType.Object,
        title: "Characters",
        buttonTitle: "Set & Detail",
        icon: "object",
        controls: {
            set: {
                type: ControlType.Enum,
                title: "Set",
                options: ["standard", "detailed", "blocks", "dots", "binary", "custom"],
                optionTitles: ["Standard  .:=#@", "Detailed  ;lXM$", "Blocks  ░▒▓█", "Dots  ·•●", "Binary  01", "Custom"],
                defaultValue: DEFAULTS.charSet,
            },
            custom: {
                type: ControlType.String,
                title: "Custom",
                defaultValue: DEFAULTS.customChars,
                description: "Darkest to brightest. Start with a space.",
                hidden: (p: any) => group(p, "characters").set !== "custom",
            },
            detail: {
                type: ControlType.Number,
                title: "Detail",
                min: 20,
                max: 260,
                step: 1,
                defaultValue: DEFAULTS.columns,
                description: "Characters per row.",
            },
        },
    },
    tone: {
        type: ControlType.Object,
        title: "Tone",
        buttonTitle: "Contrast & Brightness",
        icon: "effect",
        controls: {
            contrast: {
                type: ControlType.Number,
                title: "Contrast",
                min: 0.2,
                max: 3,
                step: 0.05,
                defaultValue: DEFAULTS.contrast,
            },
            brightness: {
                type: ControlType.Number,
                title: "Brightness",
                min: -120,
                max: 120,
                step: 1,
                defaultValue: DEFAULTS.brightness,
            },
            invert: {
                type: ControlType.Boolean,
                title: "Invert",
                defaultValue: DEFAULTS.invert,
                enabledTitle: "On",
                disabledTitle: "Off",
            },
        },
    },
    color: {
        type: ControlType.Object,
        title: "Color",
        buttonTitle: "Colors",
        icon: "color",
        controls: {
            mode: {
                type: ControlType.Enum,
                title: "Mode",
                options: ["mono", "image"],
                optionTitles: ["Single", "From image"],
                displaySegmentedControl: true,
                defaultValue: DEFAULTS.colorMode,
            },
            text: {
                type: ControlType.Color,
                title: "Text",
                defaultValue: DEFAULTS.color,
                hidden: (p: any) => group(p, "color").mode === "image",
            },
            background: {
                type: ControlType.Color,
                title: "Background",
                defaultValue: DEFAULTS.background,
            },
        },
    },
    motion: {
        type: ControlType.Object,
        title: "Motion",
        buttonTitle: "Intro, Mouse & Animation",
        icon: "interact",
        controls: {
            intro: {
                type: ControlType.Enum,
                title: "Intro",
                options: ["none", "decode"],
                optionTitles: ["Off", "Decode"],
                displaySegmentedControl: true,
                defaultValue: DEFAULTS.intro,
                description: "Plays once when the component scrolls into view.",
            },
            mouse: {
                type: ControlType.Enum,
                title: "Mouse",
                options: ["spotlight", "scramble", "lens", "none"],
                optionTitles: ["Spotlight", "Scramble", "Lens", "Off"],
                defaultValue: DEFAULTS.mouseEffect,
            },
            radius: {
                type: ControlType.Number,
                title: "Radius",
                min: 30,
                max: 400,
                step: 5,
                unit: "px",
                defaultValue: DEFAULTS.radius,
                hidden: (p: any) => group(p, "motion").mouse === "none",
            },
            ripple: {
                type: ControlType.Boolean,
                title: "Click Ripple",
                defaultValue: DEFAULTS.ripple,
                enabledTitle: "On",
                disabledTitle: "Off",
            },
            animation: {
                type: ControlType.Enum,
                title: "Animation",
                options: ["none", "boil", "rain", "shimmer", "wave", "glitch"],
                optionTitles: ["Off", "Boil", "Rain", "Shimmer", "Wave", "Glitch"],
                defaultValue: DEFAULTS.animation,
            },
            speed: {
                type: ControlType.Number,
                title: "Speed",
                min: 0.1,
                max: 4,
                step: 0.1,
                defaultValue: DEFAULTS.speed,
                hidden: (p: any) => (group(p, "motion").animation ?? "none") === "none",
            },
        },
    },
})

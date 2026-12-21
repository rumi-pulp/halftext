import * as React from "react"
import { Check, ChevronUp, Copy, Download, FileCode2, FileImage, FileText, ImageUp, RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Halftext,
  type HalftextAnimation,
  type HalftextFit,
  type HalftextFormat,
  type HalftextHandle,
  type HalftextIntro,
  type HalftextMouseEffect,
} from "@/components/halftext"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { placeholderImage } from "@/demo/placeholder"

type Option<T extends string> = { value: T; label: string; tip?: string }

const CHARSETS = [
  { value: "standard", glyphs: ".:=#@", label: "Standard" },
  { value: "detailed", glyphs: ";lXM$", label: "Detailed" },
  { value: "blocks", glyphs: "░▒▓█", label: "Blocks" },
  { value: "dots", glyphs: "·•●", label: "Dots" },
  { value: "binary", glyphs: "0101", label: "Binary" },
  { value: "custom", glyphs: "Aa_", label: "Custom" },
] as const
type CharsetChoice = (typeof CHARSETS)[number]["value"]

/** Export sizes: match the screen, or an exact resolution (re-framed to that shape). */
const SIZES = [
  { id: "1x", label: "Screen", scale: 1, file: "" },
  { id: "2x", label: "Screen 2×", scale: 2, file: "@2x" },
  { id: "hd", label: "Full HD", width: 1920, height: 1080, file: "-hd" },
  { id: "2k", label: "2K", width: 2560, height: 1440, file: "-2k" },
  { id: "4k", label: "4K", width: 3840, height: 2160, file: "-4k" },
  { id: "4k-portrait", label: "4K portrait", width: 2160, height: 3840, file: "-4k-portrait" },
] as const
type SizeId = (typeof SIZES)[number]["id"]

const FITS: Option<HalftextFit>[] = [
  { value: "cover", label: "Cover" },
  { value: "contain", label: "Contain" },
  { value: "stretch", label: "Stretch" },
]
const COLOR_MODES: Option<"mono" | "image">[] = [
  { value: "mono", label: "Single color" },
  { value: "image", label: "From image" },
]
const INTROS: Option<HalftextIntro>[] = [
  { value: "none", label: "Off" },
  { value: "decode", label: "Decode", tip: "Noise settles into the image" },
]
const MOUSE: Option<HalftextMouseEffect>[] = [
  { value: "spotlight", label: "Spotlight", tip: "Brightens around the cursor" },
  { value: "scramble", label: "Scramble", tip: "Random characters near the cursor" },
  { value: "lens", label: "Lens", tip: "Magnifies under the cursor" },
  { value: "none", label: "Off" },
]
const ANIMATIONS: Option<HalftextAnimation>[] = [
  { value: "none", label: "Off" },
  { value: "boil", label: "Boil", tip: "Characters gently flicker, like a hand-drawn loop" },
  { value: "rain", label: "Rain", tip: "Bright streaks fall down the columns" },
  { value: "shimmer", label: "Shimmer", tip: "A soft diagonal glow sweeps across" },
  { value: "wave", label: "Wave", tip: "Rows sway side to side" },
  { value: "glitch", label: "Glitch", tip: "Rows jump sideways now and then" },
]

export default function App() {
  const art = React.useRef<HalftextHandle>(null)
  const [src, setSrc] = React.useState(placeholderImage)
  const [dragging, setDragging] = React.useState(false)
  const [copied, setCopied] = React.useState(false)

  // Settings
  const [fit, setFit] = React.useState<HalftextFit>("cover")
  const [charset, setCharset] = React.useState<CharsetChoice>("standard")
  const [custom, setCustom] = React.useState(" .oO0@")
  const [columns, setColumns] = React.useState(120)
  const [contrast, setContrast] = React.useState(1.2)
  const [brightness, setBrightness] = React.useState(0)
  const [invert, setInvert] = React.useState(false)
  const [colorMode, setColorMode] = React.useState<"mono" | "image">("mono")
  const [color, setColor] = React.useState("#7cf29a")
  const [background, setBackground] = React.useState("#0b0b0c")
  const [intro, setIntro] = React.useState<HalftextIntro>("decode")
  const [mouseEffect, setMouseEffect] = React.useState<HalftextMouseEffect>("spotlight")
  const [radius, setRadius] = React.useState(140)
  const [ripple, setRipple] = React.useState(true)
  const [animation, setAnimation] = React.useState<HalftextAnimation>("none")
  const [speed, setSpeed] = React.useState(1)

  // ---------- Loading images: pick, drop anywhere, or paste ----------
  const loadFile = React.useCallback((file?: File | null) => {
    if (!file || !file.type.startsWith("image/")) return
    setSrc((prev) => {
      if (prev.startsWith("blob:")) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
  }, [])

  React.useEffect(() => {
    let depth = 0
    const hasFiles = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes("Files")
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth++
      setDragging(true)
    }
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault()
    }
    const leave = () => {
      if (--depth <= 0) {
        depth = 0
        setDragging(false)
      }
    }
    const drop = (e: DragEvent) => {
      e.preventDefault()
      depth = 0
      setDragging(false)
      loadFile(e.dataTransfer?.files[0])
    }
    const paste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((it) => it.type.startsWith("image/"))
      if (item) loadFile(item.getAsFile())
    }
    window.addEventListener("dragenter", enter)
    window.addEventListener("dragover", over)
    window.addEventListener("dragleave", leave)
    window.addEventListener("drop", drop)
    window.addEventListener("paste", paste)
    return () => {
      window.removeEventListener("dragenter", enter)
      window.removeEventListener("dragover", over)
      window.removeEventListener("dragleave", leave)
      window.removeEventListener("drop", drop)
      window.removeEventListener("paste", paste)
    }
  }, [loadFile])

  // ---------- Export ----------
  const [sizeId, setSizeId] = React.useState<SizeId>("2x")
  const [size, setSize] = React.useState({ width: 0, height: 0 })

  const save = (blob: Blob, name: string) => {
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const saveImage = async (format: HalftextFormat, transparent = false) => {
    const preset = SIZES.find((z) => z.id === sizeId)!
    const blob = await art.current?.toBlob(
      "scale" in preset
        ? { format, transparent, scale: preset.scale }
        : { format, transparent, width: preset.width, height: preset.height }
    )
    if (!blob) return
    // Some browsers can't encode every format and fall back to PNG; name the file by what we got.
    const ext = (blob.type.split("/")[1] || format).replace("jpeg", "jpg")
    save(blob, `halftext${preset.file}${transparent ? "-transparent" : ""}.${ext}`)
  }
  const saveSvg = () => {
    const svg = art.current?.toSVG()
    if (svg) save(new Blob([svg], { type: "image/svg+xml" }), "halftext.svg")
  }
  const saveTxt = () => {
    const text = art.current?.toText()
    if (text) save(new Blob([text], { type: "text/plain;charset=utf-8" }), "halftext.txt")
  }
  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(art.current?.toText() ?? "")
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <TooltipProvider delayDuration={400}>
      <div className="grid h-svh grid-cols-[1fr_340px] bg-background text-foreground max-md:h-auto max-md:grid-cols-1 max-md:grid-rows-[55svh_auto]">
        {/* Stage: the art is the only colorful thing on screen. */}
        <main className="relative min-h-0 overflow-hidden">
          <Halftext
            ref={art}
            className="absolute inset-0 cursor-crosshair touch-none"
            src={src}
            alt="Your image as ASCII art"
            fit={fit}
            charset={charset === "custom" ? custom : charset}
            columns={columns}
            contrast={contrast}
            brightness={brightness}
            invert={invert}
            colorMode={colorMode}
            color={color}
            background={background}
            intro={intro}
            mouseEffect={mouseEffect}
            radius={radius}
            ripple={ripple}
            animation={animation}
            speed={speed}
          />
          {dragging && (
            <div className="pointer-events-none absolute inset-4 grid place-items-center rounded-2xl border-2 border-dashed border-foreground/40 bg-background/70 text-sm">
              Drop to convert
            </div>
          )}
        </main>

        {/* Panel: one card per topic. */}
        <aside className="flex min-h-0 flex-col border-l bg-sidebar max-md:border-t max-md:border-l-0">
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            <header className="px-1 pb-1">
              <h1 className="text-base font-semibold tracking-tight">Halftext</h1>
              <p className="text-sm text-muted-foreground">Turn any image into live ASCII art.</p>
            </header>

            <Section title="Image">
              <label
                htmlFor="file"
                className="group relative block h-28 cursor-pointer overflow-hidden rounded-lg ring-1 ring-foreground/10"
              >
                <img src={src} alt="" className="size-full object-cover opacity-80 transition-opacity group-hover:opacity-100" />
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-2.5 pt-6 pb-2 text-xs text-white">
                  <span className="flex items-center gap-1.5 font-medium">
                    <ImageUp className="size-3.5" /> Replace image
                  </span>
                  <span className="text-white/60">or drop / paste</span>
                </span>
              </label>
              <input
                id="file"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  loadFile(e.target.files?.[0])
                  e.target.value = ""
                }}
              />
              <Choice label="Fit" value={fit} onChange={setFit} options={FITS} />
            </Section>

            <Section title="Characters">
              <ToggleGroup
                type="single"
                variant="outline"
                spacing={1.5}
                aria-label="Character set"
                value={charset}
                onValueChange={(v) => v && setCharset(v as CharsetChoice)}
                className="grid w-full grid-cols-3"
              >
                {CHARSETS.map((c) => (
                  <ToggleGroupItem
                    key={c.value}
                    value={c.value}
                    className="h-auto w-full flex-col gap-0.5 py-2 aria-checked:bg-muted aria-checked:ring-1 aria-checked:ring-foreground/25"
                  >
                    <span className="font-mono text-sm tracking-wider">{c.glyphs}</span>
                    <span className="text-[11px] font-normal text-muted-foreground">{c.label}</span>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {charset === "custom" && (
                <Sub>
                  <Input
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    spellCheck={false}
                    aria-label="Custom characters"
                    className="font-mono"
                  />
                  <p className="text-xs text-muted-foreground">Darkest to brightest. Start with a space.</p>
                </Sub>
              )}
              <SliderField
                label="Detail"
                tip="Characters per row"
                value={columns}
                display={String(columns)}
                min={20}
                max={260}
                step={1}
                onChange={setColumns}
              />
            </Section>

            <Section title="Tone">
              <SliderField label="Contrast" value={contrast} display={contrast.toFixed(2)} min={0.2} max={3} step={0.05} onChange={setContrast} />
              <SliderField
                label="Brightness"
                value={brightness}
                display={(brightness > 0 ? "+" : "") + brightness}
                min={-120}
                max={120}
                step={1}
                onChange={setBrightness}
              />
              <SwitchField id="invert" label="Invert" checked={invert} onChange={setInvert} />
            </Section>

            <Section title="Color">
              <Choice label="Color mode" value={colorMode} onChange={setColorMode} options={COLOR_MODES} hideLabel />
              <div className={cn("grid gap-2", colorMode === "mono" ? "grid-cols-2" : "grid-cols-1")}>
                {colorMode === "mono" && <Swatch label="Text" value={color} onChange={setColor} />}
                <Swatch label="Background" value={background} onChange={setBackground} />
              </div>
            </Section>

            <Section title="Motion">
              <Choice
                label="Intro"
                value={intro}
                onChange={setIntro}
                options={INTROS}
                action={
                  intro !== "none" && (
                    <Button variant="ghost" size="xs" className="h-6 gap-1 px-1.5 text-xs text-muted-foreground" onClick={() => art.current?.replayIntro()}>
                      <RotateCcw className="size-3" /> Replay
                    </Button>
                  )
                }
              />
              <Choice label="Mouse" value={mouseEffect} onChange={setMouseEffect} options={MOUSE} />
              {mouseEffect !== "none" && (
                <Sub>
                  <SliderField label="Radius" value={radius} display={radius + "px"} min={30} max={400} step={5} onChange={setRadius} />
                </Sub>
              )}
              <SwitchField id="ripple" label="Click ripple" checked={ripple} onChange={setRipple} />
              <Choice label="Animation" value={animation} onChange={setAnimation} options={ANIMATIONS} columns={3} />
              {animation !== "none" && (
                <Sub>
                  <SliderField label="Speed" value={speed} display={speed.toFixed(1) + "×"} min={0.1} max={4} step={0.1} onChange={setSpeed} />
                </Sub>
              )}
            </Section>
          </div>

          <footer className="grid grid-cols-2 gap-2 border-t p-4">
            <DropdownMenu onOpenChange={(open) => open && art.current && setSize(art.current.getSize())}>
              <DropdownMenuTrigger asChild>
                <Button className="w-full">
                  <Download /> Download <ChevronUp className="ml-auto opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-64">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Image size</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={sizeId} onValueChange={(v) => setSizeId(v as SizeId)}>
                  {SIZES.map((z) => (
                    <DropdownMenuRadioItem key={z.id} value={z.id} onSelect={(e) => e.preventDefault()}>
                      {z.label}
                      <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
                        {"scale" in z
                          ? `${Math.round(size.width * z.scale)} × ${Math.round(size.height * z.scale)}`
                          : `${z.width} × ${z.height}`}
                      </span>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <p className="px-2 pb-1 text-[11px] leading-snug text-muted-foreground">
                  HD, 2K and 4K re-frame the art to that exact shape.
                </p>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">Image</DropdownMenuLabel>
                <FormatItem icon={<FileImage />} name="PNG" note="Sharpest, and usually the smallest" onSelect={() => saveImage("png")} />
                <FormatItem icon={<FileImage />} name="PNG, transparent" note="No background, for layering" onSelect={() => saveImage("png", true)} />
                <FormatItem icon={<FileImage />} name="JPEG" note="Opens anywhere, solid background" onSelect={() => saveImage("jpeg")} />
                <FormatItem icon={<FileImage />} name="WebP" note="Modern web format" onSelect={() => saveImage("webp")} />
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">Vector and text</DropdownMenuLabel>
                <FormatItem icon={<FileCode2 />} name="SVG" note="Scales to any size, editable" onSelect={saveSvg} />
                <FormatItem icon={<FileText />} name="TXT" note="Plain characters" onSelect={saveTxt} />
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" className="w-full" onClick={copyText}>
              {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy text"}
            </Button>
          </footer>
        </aside>
      </div>
    </TooltipProvider>
  )
}

/* ---------- Small building blocks for the panel ---------- */

function FormatItem({ icon, name, note, onSelect }: { icon: React.ReactNode; name: string; note: string; onSelect: () => void }) {
  return (
    <DropdownMenuItem onSelect={onSelect} className="items-start gap-2.5 py-1.5">
      <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">{icon}</span>
      <span className="flex flex-col">
        <span>{name}</span>
        <span className="text-xs text-muted-foreground">{note}</span>
      </span>
    </DropdownMenuItem>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card size="sm" className="gap-3">
      <CardHeader>
        <CardTitle className="text-xs font-medium tracking-wider text-muted-foreground uppercase">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  )
}

/** A setting that belongs to the one above it. */
function Sub({ children }: { children: React.ReactNode }) {
  return <div className="-mt-1.5 space-y-2 border-l pl-3">{children}</div>
}

function FieldTop({ label, value, tip, action }: { label: string; value?: string; tip?: string; action?: React.ReactNode }) {
  const text = <span className="text-sm text-muted-foreground">{label}</span>
  return (
    <div className="flex min-h-6 items-center justify-between">
      {tip ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="cursor-help underline decoration-muted-foreground/40 decoration-dotted underline-offset-4">{text}</span>
          </TooltipTrigger>
          <TooltipContent>{tip}</TooltipContent>
        </Tooltip>
      ) : (
        text
      )}
      {value !== undefined && <span className="font-mono text-xs text-foreground tabular-nums">{value}</span>}
      {action}
    </div>
  )
}

function SliderField(props: {
  label: string
  value: number
  display: string
  min: number
  max: number
  step: number
  tip?: string
  onChange: (v: number) => void
}) {
  return (
    <div className="space-y-2.5">
      <FieldTop label={props.label} value={props.display} tip={props.tip} />
      <Slider
        aria-label={props.label}
        value={[props.value]}
        min={props.min}
        max={props.max}
        step={props.step}
        onValueChange={([v]) => props.onChange(v)}
      />
    </div>
  )
}

function SwitchField({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <Label htmlFor={id} className="font-normal text-muted-foreground">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

function Choice<T extends string>(props: {
  label: string
  value: T
  options: Option<T>[]
  onChange: (v: T) => void
  columns?: number
  hideLabel?: boolean
  action?: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      {!props.hideLabel && <FieldTop label={props.label} action={props.action} />}
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        spacing={props.columns ? 1 : 0}
        aria-label={props.label}
        value={props.value}
        onValueChange={(v) => v && props.onChange(v as T)}
        className={cn("w-full", props.columns && "grid grid-cols-3")}
      >
        {props.options.map((o) => {
          const item = (
            <ToggleGroupItem key={o.value} value={o.value} className="flex-1 px-1.5 text-xs aria-checked:bg-muted aria-checked:text-foreground">
              {o.label}
            </ToggleGroupItem>
          )
          return o.tip ? (
            <Tooltip key={o.value}>
              <TooltipTrigger asChild>{item}</TooltipTrigger>
              <TooltipContent>{o.tip}</TooltipContent>
            </Tooltip>
          ) : (
            item
          )
        })}
      </ToggleGroup>
    </div>
  )
}

function Swatch({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="size-4 shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border [&::-webkit-color-swatch]:border-foreground/20 [&::-webkit-color-swatch-wrapper]:p-0"
      />
      {label}
      <span className="ml-auto font-mono text-[11px] uppercase">{value}</span>
    </label>
  )
}

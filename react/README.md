# Halftext (React + shadcn/ui)

Turns any image into live ASCII art, with mouse effects, click ripples, a decode intro and looping animations.

- `src/components/halftext.tsx`: the component. It's a single file that depends only on React.
- `src/App.tsx`: the demo, with its settings panel built from shadcn/ui pieces.
- `public/r/halftext.json`: the shadcn registry file, so other projects can install the component.

## Run the demo

```bash
npm install
npm run dev
```

## Use the component

```tsx
import { Halftext } from "@/components/halftext"

<Halftext
  src="/hero.jpg"
  className="h-[480px] w-full"
  columns={140}
  charset="blocks"          // or your own: " .oO0@"
  colorMode="image"
  mouseEffect="spotlight"
  animation="rain"
  intro="decode"
/>
```

The component fills whatever box you give it, so set a size with `className` or `style`.

| Prop | Default | Options |
|---|---|---|
| `src`, `alt` | none | Image URL. Images on other domains need CORS headers. |
| `columns` | `120` | Characters per row |
| `fit` | `"cover"` | `cover`, `contain`, `stretch` |
| `charset` | `"standard"` | `standard`, `detailed`, `blocks`, `dots`, `binary`, or your own characters from darkest to brightest |
| `contrast` / `brightness` / `invert` | `1.2` / `0` / `false` | |
| `colorMode` | `"mono"` | `mono` (uses `color`) or `image` |
| `color` / `background` | `#7cf29a` / `#0b0b0c` | |
| `mouseEffect` / `radius` | `"spotlight"` / `140` | `spotlight`, `scramble`, `lens`, `none` |
| `ripple` | `true` | Clicks send a ring outward |
| `animation` / `speed` | `"none"` / `1` | `boil`, `rain`, `shimmer`, `wave`, `glitch` |
| `intro` | `"decode"` | Plays once when the image has loaded and is on screen |

To control the component from code, pass a `ref`:

```tsx
const art = useRef<HalftextHandle>(null)

await art.current?.toBlob({ format: "png", scale: 2 })              // 2× the on-screen size
await art.current?.toBlob({ format: "jpeg", width: 3840, height: 2160 }) // exact 4K frame
await art.current?.toBlob({ format: "png", transparent: true })       // no background
art.current?.toSVG()      // vector SVG document as a string
art.current?.toText()     // plain characters, one line per row
art.current?.replayIntro()
```

Exports are clean still frames: they leave out the mouse effect, ripples and the intro, but keep the current animation frame. `scale` multiplies the on-screen size. `width` and `height` give an exact frame such as 4K (3840 × 2160): the art is re-framed to that shape with the same number of columns, and the image is fitted again using `fit`. Either way, sizes are capped at 8192 px per side. A 4K export takes well under a second. For ASCII art, PNG is usually both the sharpest and the smallest file, because the flat colors compress well without loss.

The component pauses when it's scrolled out of view. It also skips the intro and looping animations when the system's "reduce motion" setting is on.

## Install it in another shadcn project

```bash
npm run registry:build
```

Host `public/r/halftext.json` anywhere public (for example, deploy this app), then in the other project run:

```bash
npx shadcn@latest add https://YOUR-SITE/r/halftext.json
```

## License

Halftext is released under the [MIT License](LICENSE): anyone may use, change and sell it, as long as the copyright notice stays in. Every source file of the component carries a short license header for the same reason.

Third-party code is covered in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The build also writes `dist/THIRD_PARTY_NOTICES.md` with the license of every package bundled into the app; keep it with the deployed site.

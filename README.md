# Halftext

Turn any image into live ASCII art: it reacts to the mouse and click ripples, plays a decode intro and loops animations, and exports to PNG, JPEG, WebP, SVG or plain text, up to 4K.

```text
                               ...... .
                        .................
                   ...........................
                 ................................
              ...........:..........................
             .............            ...............
            ..........  ..:::::::::...    .............
          .......... .::-========---:::..   ............
         ......... .:-=++*******++===--::..   ...........
        ........ .:-=+*#%%%%%###**+++==--::..   ..........
        ....... .:-+*#%@@@@@@%%%##**++==--::..   .....-====
      ........ .:-+*#%@@@@@@@@%%%##**++==--::..   ........=#
      ....... ::-=+#%%@@@@@@@@@%%###**++==--::..   .......##
      ....... .:=+*#%%@@@@@@@@%%%###**++==--::...  ......*#.
      ......  :-=+*##%%@@@@@@%%%%###**++==---::..   ....##..
     ....... .:-=+**##%%%%%%%%%%###***++==---::..   ..-#.....
     ....... .:-==+**###%%%%%%####***+++==---::..   ##.......
     ....... .::-=++**###########***+++===--:::.. #..........
     .....==  .:--=++****#####*****+++===---::.##   ........
     ...==..  .::-===+++*********++++===---:%*..    .........
   .  ==.....  .::--===++++++++++++====-#%:::...   .........
     ==......  ..::---======++======#%---:::...    ...-.....
    ==........  ..:::----=======%#-----::::...    .........
    =#.........   ..::::--%%*-------:::::....    ..........
     ####:...... .####::::::::::::::::.....     ...........
        ..........   ......:::::::.......     ...........
          ..........     .............      ............
          ............                    .............
            ..............            ................
              .......................................
               ...................................
                  ..............................
                    ..........................
                         .................
                             .  .
```

<sub>The demo image at 64 columns, copied straight out of Halftext.</sub>

## Three ways to use it

| | What it is | Start here |
|---|---|---|
| **Single-file demo** | One HTML file with no dependencies and no build step. Open it and drop in an image. | [`index.html`](index.html) |
| **React component** | `<Halftext />`, a single file that depends only on React, plus a full demo app built with shadcn/ui. | [`react/`](react) |
| **Framer component** | The same effect as a Framer code component, with grouped controls in Framer's properties panel. | [`framer/Halftext.tsx`](framer/Halftext.tsx) |

## Features

- **Any image:** upload, drag and drop, or paste. Fit it with cover, contain or stretch.
- **Characters:** standard, detailed, blocks (`░▒▓█`), dots, binary, or your own set. Detail ranges from a coarse 20 columns to a fine 260.
- **Tone and color:** contrast, brightness and invert. Draw in one color, or take each character's color from the image.
- **Mouse effects:** a spotlight, scrambled characters or a magnifying lens follow the pointer. Clicks send out a ripple.
- **Motion:** a decode intro, plus looping animations: boil, rain, shimmer, wave and glitch.
- **Export:** PNG (optionally with a transparent background), JPEG, WebP, SVG or TXT. Sizes include the on-screen size, 2×, Full HD, 2K, 4K and 4K portrait.
- **Well behaved:** pauses when scrolled out of view, respects the system's "reduce motion" setting, and stays sharp on high-density screens.

## Quick start

### Try it without installing anything

Download [`index.html`](index.html) and open it in your browser.

### Run the React app

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
git clone https://github.com/rumi-pulp/halftext.git
cd halftext/react
npm install
npm run dev
```

Then open http://localhost:5173.

## Add it to your own project

### With shadcn

In a project set up with [shadcn/ui](https://ui.shadcn.com):

```bash
npx shadcn@latest add https://raw.githubusercontent.com/rumi-pulp/halftext/main/react/public/r/halftext.json
```

This adds `components/halftext.tsx`. Without shadcn, copy [`react/src/components/halftext.tsx`](react/src/components/halftext.tsx) into your project; React is all it needs.

### Use it

```tsx
import { Halftext } from "@/components/halftext"

export function Hero() {
  return (
    <Halftext
      src="/hero.jpg"
      className="h-[480px] w-full"
      columns={140}
      charset="blocks"
      colorMode="image"
      mouseEffect="spotlight"
      animation="rain"
    />
  )
}
```

The component fills the box you give it, so set its size with `className` or `style`. Every prop, and the export API (`toBlob`, `toSVG`, `toText`), is listed in the [React README](react/README.md).

### In Framer

1. In your Framer project, open **Assets → Code** and create a new code file.
2. Replace its contents with [`framer/Halftext.tsx`](framer/Halftext.tsx).
3. Drag **Halftext** onto the canvas and pick an image in the properties panel.

The Framer canvas shows a still frame. The motion and mouse effects run in Preview and on the published site.

## Good to know

- **Images from other websites** need CORS headers that allow reading their pixels. Without them, browsers block the conversion. Your own uploads and images on the same site always work.
- **For crisp exports, use PNG.** ASCII art has large flat areas, so PNG is usually both the sharpest format and the smallest file.
- **HD, 2K and 4K exports re-frame the art** to that exact shape, rather than stretching the on-screen view.

## Project structure

```text
index.html               Single-file demo
framer/Halftext.tsx      Framer code component
react/
  src/components/halftext.tsx   The <Halftext /> component
  src/App.tsx                   Demo app and settings panel
  public/r/halftext.json        shadcn install file
```

## License

[MIT](LICENSE): free to use, change and sell, as long as the copyright notice stays in. Third-party code is credited in [`react/THIRD_PARTY_NOTICES.md`](react/THIRD_PARTY_NOTICES.md).

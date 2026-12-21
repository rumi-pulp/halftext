# Third-party notices

Halftext is released under the MIT License (see `LICENSE`).

## In this source code

The components in `src/components/ui/` come from [shadcn/ui](https://ui.shadcn.com),
copied into this project and adapted, under the MIT License below. The Halftext
component itself (`src/components/halftext.tsx`) depends only on React.

```text
MIT License

Copyright (c) 2023 shadcn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```

## In the built app

`npm run build` writes `dist/THIRD_PARTY_NOTICES.md`, listing every package bundled
into the app (React, Radix UI, Lucide, Tailwind CSS, the Geist font and others) with
its full license text. Keep that file with the app wherever you host it.

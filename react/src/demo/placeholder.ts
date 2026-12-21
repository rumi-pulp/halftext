/** Draws the demo's placeholder planet and returns it as an image URL. */
export function placeholderImage(): string {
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
  return c.toDataURL("image/jpeg", 0.92)
}

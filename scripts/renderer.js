// The same grid and brightness values feed both rendering paths.
function createRenderer(canvas, frame) {
  const stage = canvas.parentElement
  const ramp = ".:;-~=+x*%#@"
  const width = 808, height = 696
  let size = 8, gpu, colors, active = true
  let refresh = () => {}

  function paint(cols, rows, plot) {
    for (const {x,y,light,glyph} of frame(cols,rows)) {
      const tone = Math.max(0, Math.min(11, Math.round(light*11)))
      plot(Math.round(x), Math.round(y), glyph || ramp[tone], colors[tone])
    }
  }

  function fallback() {
    if (stage.dataset.engine === "canvas") return
    stage.dataset.engine = "canvas"
    gpu?.destroy()
    gpu = null
    const replacement = document.createElement("canvas")
    replacement.setAttribute("aria-hidden","true")
    canvas.replaceWith(replacement)
    const ctx = replacement.getContext("2d")
    replacement.width = width
    replacement.height = height
    refresh = () => {
      ctx.clearRect(0,0,width,height)
      ctx.font = "bold " + size*1.52 + "px monospace"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      paint(Math.floor(width/size),Math.floor(height/size),(x,y,char,color) => {
        ctx.fillStyle = "rgb(" + color.join(",") + ")"
        ctx.fillText(char,width/2+x*size,height/2+y*size)
      })
    }
    refresh()
  }

  async function init() {
    canvas.width = width
    canvas.height = height
    if (!window.textmode || !canvas.getContext("webgl2",{alpha:true,antialias:false})) return fallback()
    canvas.addEventListener("webglcontextlost", fallback, {once:true})
    gpu = textmode.create({canvas,width,height,fontSize:size,pixelDensity:1,frameRate:30,
      loadingScreen:{transition:"none"}})
    gpu.draw(() => {
      gpu.clear()
      gpu.cellColor(0,0)
      paint(gpu.grid.cols,gpu.grid.rows,(x,y,char,color) => {
        gpu.push()
        gpu.translate(x,y)
        gpu.char(char)
        gpu.charColor(...color)
        gpu.point()
        gpu.pop()
      })
      stage.dataset.engine = "textmode"
    })
    await gpu.setup(() => {})
    refresh = () => { if (!active) gpu.redraw() }
    if (!active) { gpu.noLoop(); refresh() }
  }

  let lastFrame = 0, enabled = true
  function syncMotion() {
    active = enabled && !document.hidden
    if (gpu) {
      if (active) gpu.loop()
      else gpu.noLoop()
    }
    if (!document.hidden) refresh()
  }
  document.addEventListener("visibilitychange",syncMotion)
  gsap.ticker.add(now => {
    if (active && !gpu && now-lastFrame >= 1/30) {
      lastFrame = now
      refresh()
    }
  })
  return {
    start() { init().catch(fallback) },
    color(rgb) {
      colors = Array.from(ramp, (_,i) => rgb.map(c => Math.round(c*(.31+i*.064))))
      refresh()
    },
    configure(density, motion) {
      size = {Low:14, Medium:10, High:8}[density]
      enabled = motion
      if (gpu) gpu.fontSize(size)
      syncMotion()
    },
    refresh() { refresh() }
  }
}

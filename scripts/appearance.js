// This local script runs in <head>, before any of the visible markup.
// Read only known settings. A blocked file:// storage area is harmless.
const appearanceThemes = {
  Vermilion:"#ff513c", Phosphor:"#55ff88", Glacier:"#54b9ff",
  Ultraviolet:"#b391ff", Amber:"#ffb547", Monochrome:"#e8e8e8", Sakura:"#ff80b5"
}
const appearanceDefaults = {theme:"Vermilion",density:"High",motion:true,crt:true,cursor:true}
const initialAppearance = {...appearanceDefaults}
const appearanceToggles = ["motion","crt","cursor"]
try {
  const saved = JSON.parse(localStorage.getItem("diamux.appearance"))
  if (typeof saved?.theme==="string" && Object.hasOwn(appearanceThemes,saved.theme)) initialAppearance.theme = saved.theme
  if (["Low","Medium","High"].includes(saved?.density)) initialAppearance.density = saved.density
  if (saved?.version===2) {
    for (const key of appearanceToggles) {
      if (typeof saved[key]==="boolean") initialAppearance[key] = saved[key]
    }
  }
} catch { /* Storage is optional. */ }
document.documentElement.style.setProperty("--red",appearanceThemes[initialAppearance.theme])
document.documentElement.classList.toggle("crt",initialAppearance.crt)

function updateFavicon(color) {
  const icon = document.querySelector('link[rel="icon"]')
  const diamond = document.querySelector(".brand path").getAttribute("d")
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">' +
    '<rect width="40" height="40" rx="8" fill="#0b0b0d"/>' +
    '<path transform="translate(2.5 6)" fill="' + color + '" d="' + diamond + '"/></svg>'
  icon.href = "data:image/svg+xml," + encodeURIComponent(svg)
}

function setupAppearance(figures) {
  const themes = appearanceThemes, prefs = initialAppearance
  const defaults = appearanceDefaults, toggles = appearanceToggles
  const root = document.documentElement
  const ripple = document.createElement("pre")
  ripple.className = "ripple"
  ripple.setAttribute("aria-hidden","true")
  document.body.append(ripple)
  let lastCell = ""
  document.addEventListener("pointermove", event => {
    if (!prefs.cursor || !prefs.motion || reduced.matches || event.pointerType !== "mouse") return
    const x = Math.round(event.clientX/18), y = Math.round(event.clientY/18)
    if (lastCell === x+":"+y) return
    lastCell = x+":"+y
    ripple.style.left = (x-6)*18+"px"
    ripple.style.top = (y-6)*18+"px"
    const symbols = ".  + : /   ."
    ripple.textContent = Array.from({length:13},(_,row) =>
      Array.from({length:13},(_,col) => symbols[((x+col)*11+(y+row)*7)%symbols.length]).join("")
    ).join("\n")
    gsap.fromTo(ripple,{opacity:.43},{opacity:0,duration:.85,overwrite:true})
  })
  const swatches = document.querySelector("#swatches")
  const density = document.querySelector("#density")
  function save() {
    try { localStorage.setItem("diamux.appearance",JSON.stringify({version:2,...prefs})) } catch {}
  }

  function channels(color) {
    return {r:parseInt(color.slice(1,3),16), g:parseInt(color.slice(3,5),16), b:parseInt(color.slice(5),16)}
  }
  const rgb = channels(themes[prefs.theme])
  function applyTheme(animate=true) {
    const color = themes[prefs.theme]
    updateFavicon(color)
    document.querySelector("#themeName").textContent = prefs.theme
    for (const swatch of swatches.children) {
      swatch.setAttribute("aria-pressed",swatch.title===prefs.theme)
    }
    gsap.to(rgb,{
      ...channels(color),
      duration:animate && prefs.motion && !reduced.matches ? .45 : 0, overwrite:true,
      onUpdate() {
        const channels = [rgb.r,rgb.g,rgb.b].map(Math.round)
        root.style.setProperty("--red","rgb("+channels.join(",")+")")
        figures.color(channels)
      }
    })
    document.dispatchEvent(new Event("diamux-theme"))
  }
  for (const [name,color] of Object.entries(themes)) {
    const button = document.createElement("button")
    button.setAttribute("aria-label",name)
    button.title = name
    button.textContent = "###"
    button.style.setProperty("--chip",color)
    button.onclick = () => {
      prefs.theme = name
      applyTheme()
      save()
    }
    swatches.append(button)
  }

  function apply() {
    const motion = prefs.motion && !reduced.matches
    for (const button of density.children) {
      button.setAttribute("aria-pressed",button.textContent === prefs.density)
    }
    for (const key of toggles) {
      document.getElementById(key).setAttribute("aria-pressed",prefs[key])
      root.classList.toggle(key,key==="motion" ? motion : prefs[key])
    }
    figures.configure(prefs.density,motion,prefs.cursor)
    document.dispatchEvent(new Event("diamux-motion"))
    save()
  }
  for (const key of toggles) {
    document.getElementById(key).onclick = () => {
      prefs[key] = !prefs[key]
      apply()
    }
  }
  for (const button of density.children) {
    button.onclick = () => { prefs.density = button.textContent; apply() }
  }
  document.querySelector("#reset").onclick = () => {
    Object.assign(prefs,defaults)
    apply()
    applyTheme()
  }
  for (const group of [swatches,density]) {
    group.onkeydown = event => {
      if (!["ArrowLeft","ArrowRight"].includes(event.key)) return
      event.preventDefault()
      const buttons = [...group.children]
      const move = event.key === "ArrowRight" ? 1 : -1
      const next = buttons[(buttons.indexOf(event.target)+move+buttons.length)%buttons.length]
      next.focus()
      next.click()
    }
  }
  figures.color([rgb.r,rgb.g,rgb.b])
  reduced.addEventListener("change",apply)
  apply()
  applyTheme(false)
  figures.start()
  return prefs
}

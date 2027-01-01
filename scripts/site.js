const figures = createFigures(document.querySelector("canvas"))
const reduced = matchMedia("(prefers-reduced-motion: reduce)")
const preferences = setupAppearance(figures)
animateIdentity()

const nav = document.querySelector("nav")
const menu = [...nav.children]
const panel = document.querySelector("article")
const details = document.querySelector("#details")
const title = document.querySelector("h2")
const calculator = document.querySelector("#calculator")
const appearance = document.querySelector("#appearance")
const trigger = document.querySelector(".tune")
let previousFigure
const views = document.querySelector(".views")
const rain = document.createElement("div")
rain.className = "matrix-rain"
rain.setAttribute("aria-hidden","true")
views.append(rain)
const emitControl = asciiEmitter(views,24)
function copyWave(control) {
  clipboardWave(control,false)
}
function pasteWave(control) {
  clipboardWave(control,true)
}
function clipboardWave(control,inward) {
  if (!preferences.motion || reduced.matches || !control.isConnected) return
  const box = control.getBoundingClientRect()
  const area = views.getBoundingClientRect()
  if (!box.width || !area.height) return
  recoil(control,inward ? 2.7 : 1.65,inward ? -1 : 1,inward)
  const count = box.width<150 ? 6 : 14
  for (let i=0;i<count;i++) {
    const x = box.left-area.left+box.width*(i+.5)/count
    const y = (inward ? box.top : box.bottom)-area.top
    emitControl(100*x/area.width,100*y/area.height,5,-10-4*Math.sin(i),.16+.015*i,inward)
  }
}
let shower
let closing
let warningRow
function motionEnabled() {
  return preferences.motion && !reduced.matches && !document.hidden
}
function stopRain() {
  shower?.kill()
  if (warningRow) {
    warningRow.style.removeProperty("--reveal")
    warningRow = null
  }
  if (closing) {
    closing.hidden = true
    closing.inert = false
    closing = null
  }
  rain.replaceChildren()
}
function settleViews() {
  stopRain()
  for (const drop of views.querySelectorAll(".key-drop")) drop.remove()
  for (const animation of views.getAnimations({subtree:true})) {
    if (animation.id==="ascii-feedback") animation.cancel()
  }
  for (const slider of views.querySelectorAll("input[type=range]")) {
    for (const tween of gsap.getTweensOf(slider)) tween.progress(1)
  }
}
document.addEventListener("diamux-motion",settleViews)
document.addEventListener("visibilitychange",settleViews)

// Switch layout once. During exit the old row keeps its place but cannot take focus.
function foldSection(node,open,duration=timing.panel) {
  if (open===(!node.hidden && closing!==node)) return
  stopRain()
  node.hidden = false
  if (!startRain(node,duration,!open)) node.hidden = !open
  else if (!open) {
    node.inert = true
    closing = node
  }
}

function showMessage(node,message) {
  if (node.textContent===message) return
  node.textContent = message
  if (message) startRain(node,timing.panel)
}

// Cover small runs of rendered text with random characters. Only the rectangles
// are used, so labels, native selection and screen reader output stay intact.
function rainText(parent,box) {
  const runs = []
  const fragment = document.createDocumentFragment()
  const walker = document.createTreeWalker(parent,NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  while (walker.nextNode() && runs.length<160) {
    const node = walker.currentNode
    if (!node.length || node.parentElement.closest("input,textarea,select,svg,.key-shell,.ascii-icon,[aria-hidden=true]")) continue
    range.selectNodeContents(node)
    const lines = [...range.getClientRects()].filter(rect=>rect.width>=5 && rect.height>=5)
    const rule = node.parentElement.id==="sharedDevice" && lines.length
      ? node.parentElement.getBoundingClientRect() : null
    for (const [line,rect] of lines.entries()) {
      const count = Math.ceil(rect.width/24)
      for (let i=0;i<count && runs.length<160;i++) {
        const run = document.createElement("i")
        const width = rect.width/count
        Object.assign(run.style,{left:rect.left-box.left+i*width+"px",top:rect.top-box.top+"px",
          width:Math.ceil(width)+"px",height:rect.height+"px"})
        const delay = Math.min(.38,(rect.top-box.top)/box.height*.38)
        const at = Math.floor(3+delay*13+Math.random()*7)
        if (rule && i===0) {
          // Each segment resolves on the same frame as the start of its line.
          const segment = document.createElement("i")
          segment.className = "rain-rule"
          const height = rule.height/lines.length
          Object.assign(segment.style,{left:rule.left-box.left+"px",
            top:rule.top-box.top+line*height+"px",height:Math.ceil(height)+"px"})
          fragment.append(segment)
          runs.push({run:segment,at,size:1})
        }
        fragment.append(run)
        runs.push({run,at,size:4})
      }
    }
  }
  rain.append(fragment)
  return runs
}

// Each column falls independently, with a bright tip and a diminishing tail.
// Keep decoration outside the form, selection and accessibility tree.
function startRain(parent,duration=timing.rain,reverse=false) {
  if (!motionEnabled()) return
  stopRain()
  const bounds = views.getBoundingClientRect()
  const box = parent.getBoundingClientRect()
  if (!box.width || !box.height) return
  rain.dataset.direction = reverse ? "up" : "down"
  rain.style.left = 100*(box.left-bounds.left)/bounds.width+"%"
  rain.style.width = 100*box.width/bounds.width+"%"
  const height = Math.min(box.height,bounds.height)
  rain.style.top = (box.top-bounds.top)+"px"
  rain.style.height = height+"px"
  const micro = duration===timing.micro || height<70
  const count = Math.min(micro ? 18 : 34,Math.ceil(box.width/(micro ? 24 : 16)))
  const runs = rainText(parent,box)
  const glyphs = asciiSymbols
  const strips = []
  for (let i=0;i<count;i++) {
    const node = document.createElement("span")
    node.style.left = (i+Math.random()*.7)*100/count+"%"
    const length = micro ? 1 : 3+Math.floor(Math.random()*5)
    const tip = document.createElement("b")
    node.textContent = Array.from({length},()=>glyphs[Math.floor(Math.random()*glyphs.length)]).join("\n")+"\n"
    tip.textContent = "#"
    if (reverse) node.prepend(tip,"\n")
    else node.append(tip)
    rain.append(node)
    const start = Math.random()*height*(micro ? .21 : .5)-(reverse ? 0 : length*13)
    strips.push({node,tip,start,travel:height*(.45+Math.random()*.48),delay:Math.random()*.2})
  }
  if (parent.id==="sharedDevice") warningRow = parent
  const clock = {t:0}
  let frame = -1
  function paint(step) {
    // Text and rule share glyph swaps and fades. Only the falling columns glide.
    const changed = step!==frame
    frame = step
    if (warningRow) {
      const t = reverse ? 1-clock.t : clock.t
      warningRow.style.setProperty("--reveal",t*t*(3-2*t))
    }
    for (const {run,at,size} of runs) {
      const fade = Math.max(0,Math.min(1,(clock.t*16-at+1)/2))
      if (parent===closing) run.style.color = "color-mix(in srgb,var(--red) "+(100-100*fade)+"%,transparent)"
      else run.style.opacity = 1-fade
      if (changed && fade<1) run.textContent = randomGlyphs(size)
    }
    for (const strip of strips) {
      const t = Math.max(0,Math.min(1,(clock.t-strip.delay)/.76))
      const y = strip.start+t*(1.22-.22*t)*strip.travel
      strip.node.style.transform = "translateY("+(reverse ? height-y : y)+"px)"
      strip.node.style.opacity = Math.min(micro ? .7 : .82,t*6,(1-t)*2.5)
      if (changed && step%2===0) strip.tip.textContent = glyphs[Math.floor(Math.random()*glyphs.length)]
    }
  }
  paint(0)
  shower = gsap.to(clock,{t:1,duration,ease:"none",
    onUpdate:()=>paint(Math.floor(clock.t*16)),onComplete:stopRain})
  return true
}

function revealRows(parent,duration=timing.rain,reverse=false) {
  startRain(parent,duration,reverse)
}

// Only a matching press charges the release. Keyboard clicks still get feedback.
let press
document.addEventListener("pointerdown",event=>{
  press = {control:event.target.closest("button,a,input[type=checkbox]"),time:performance.now()}
},true)
document.addEventListener("pointercancel",()=>{ press=null })
window.addEventListener("blur",()=>{ press=null })
// A single pool in the panel survives view changes without changing labels.
document.addEventListener("click",event=>{
  if (!preferences.motion || reduced.matches) return
  const control = event.target.closest("button,a,input[type=checkbox]")
  if (!control || control.disabled || control.id==="motion") return
  const box = control.getBoundingClientRect()
  if (!box.width) return
  const rect = views.getBoundingClientRect()
  const x = event.detail ? event.clientX : box.left+box.width*.5
  const y = event.detail ? event.clientY : box.top+box.height*.5
  const charge = event.detail && press?.control===control ?
    Math.min(1,Math.max(0,(performance.now()-press.time-160)/700)) : 0
  press = null
  recoil(control,1.35+charge*1.9)
  if (views.contains(control)) {
    const position = Math.max(6,Math.min(94,100*(x-rect.left)/rect.width))
    scatterAt(emitControl,position,100*(y-rect.top)/rect.height,charge)
  }
},true)

function decodeLabel(node,original) {
  if (!preferences.motion || reduced.matches) return
  const order = Array.from(original,()=>Math.random()*.82+.12)
  const cursor = {t:0}
  const symbols = "+/?#%*01"
  return gsap.to(cursor,{t:1,duration:timing.label,ease:"none",onUpdate(){
    node.textContent = Array.from(original,(letter,i)=>letter===" " || order[i]<cursor.t ?
      letter : symbols[(i+Math.floor(cursor.t*9))%symbols.length]).join("")
  },onComplete:()=>{node.textContent=original}})
}
function toggleAppearance(open) {
  appearance.hidden = !open
  trigger.setAttribute("aria-expanded",open)
  const current = menu.some(link => link.hash === location.hash) ? panel : nav
  current.hidden = open
  if (open) {
    if (location.hash==="#radial") calculator.dispatchEvent(new Event("leave"))
    previousFigure = document.querySelector(".stage").dataset.shape || "diamond"
    figures.show("appearance")
    revealRows(appearance)
    appearance.querySelector("h2").focus({preventScroll:true})
  } else {
    if (location.hash === "#radial") showRadialFigure()
    else figures.show(previousFigure)
    revealRows(current,timing.rain,true)
    trigger.focus({preventScroll:true})
  }
}
trigger.onclick = () => toggleAppearance(appearance.hidden)
document.querySelector("#closeAppearance").onclick = document.querySelector("#done").onclick = () => toggleAppearance(false)
appearance.querySelector("h2").prepend(asciiIcon("appearance"))
let lastPage = null
let keyboard = false
let restoringFocus = false
document.addEventListener("pointerdown", () => { keyboard = false })
document.addEventListener("pointermove", () => {
  if (keyboard && nav.contains(document.activeElement)) document.activeElement.blur()
  keyboard = false
})
function asciiIcon(name) {
  const icon = document.createElement("b")
  icon.className = "ascii-icon"
  icon.setAttribute("aria-hidden","true")
  if (["cs2","socials","osu!"].includes(name)) icon.classList.add("round-icon")
  icon.textContent = icons[name].join("\n")
  if (name==="osu!") {
    icon.classList.add("osu-mark")
    const wordmark = document.createElement("span")
    wordmark.textContent = "osu!"
    icon.append(wordmark)
  }
  return icon
}
const menuIcon = {"#gear":"Mouse","#radial":"Tablet","#osu":"osu!"}
for (const link of menu) {
  link.prepend(asciiIcon(menuIcon[link.hash] || link.hash.slice(1)))
  const label = link.querySelector(":scope > span, :scope > div > span")
  const original = label.textContent
  if (!link.hasAttribute("aria-label")) link.setAttribute("aria-label",original)
  let reveal
  link.onpointerleave = link.onblur = () => {
    reveal?.kill()
    label.textContent = original
  }
  link.onpointerenter = link.onfocus = link.onclick = event => {
    if (restoringFocus || (event.type==="pointerenter" && event.pointerType==="touch")) return
    figures.show(link.hash.slice(1))
    if (!reveal?.isActive()) reveal = decodeLabel(label,original)
  }
}
function showDiamond() {
  figures.show("diamond")
}
for (const target of document.querySelectorAll("#home h1, .brand, .tune b")) {
  target.onpointerenter = () => { if (!nav.hidden) showDiamond() }
}
document.querySelector(".brand").onclick = () => {
  if (!appearance.hidden) toggleAppearance(false)
  lastPage = null
  showDiamond()
}

function addRow(label, value, url) {
  const row = document.createElement(url ? "a" : "div")
  row.className = url ? "external" : "row"
  if (url) {
    if (new URL(url).protocol !== "https:") throw Error("HTTPS required")
    row.href = url
    row.target = "_blank"
    row.rel = "noopener noreferrer"
    row.textContent = label
    const index = details.childElementCount
    row.onfocus = row.onpointerenter = row.onclick = () => figures.beacon(index)
  } else {
    row.append(document.createElement("span"))
    row.firstChild.textContent = label
  }
  const text = document.createElement("span")
  text.textContent = value
  if (Object.hasOwn(icons,label)) {
    const icon = asciiIcon(label)
    if (url) row.prepend(icon)
    else row.firstChild.prepend(icon)
  }
  row.append(text)
  details.append(row)
}

function showOsu(filter = false) {
  details.replaceChildren()
  const game = profile.osu
  const tabs = document.createElement("div")
  tabs.className = "tabs"
  for (const [label,isFilter] of [["Setup",false],["Filter settings",true]]) {
    const button = document.createElement("button")
    button.textContent = label
    button.setAttribute("aria-pressed",isFilter === filter)
    button.onclick = () => {
      showOsu(isFilter)
      revealRows(details,timing.panel,!isFilter)
      details.querySelector('[aria-pressed="true"]').focus({preventScroll:true})
    }
    tabs.append(button)
  }
  details.append(tabs)
  if (filter) {
    const name = document.createElement("strong")
    name.textContent = game.filter
    details.append(name)
    game.parameters.forEach(item => addRow(...item))
    const shortcut = document.createElement("a")
    shortcut.className = "copy"
    shortcut.href = "#radial"
    shortcut.textContent = "Area calculator >"
    details.append(shortcut)
  } else {
    addRow("Tablet",game.tablet)
    addRow("Area",game.area)
    addRow("Actuation",game.actuation)
    addRow("Rapid Trigger",game.rapidTrigger)
    const code = document.createElement("code")
    code.textContent = game.wootility
    const copy = document.createElement("button")
    copy.className = "copy"
    copy.textContent = "Copy Wootility code"
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(game.wootility)
        copyWave(copy)
        copy.textContent = "Copied"
        setTimeout(() => { copy.textContent = "Copy Wootility code" },1800)
      } catch {
        const selection = getSelection()
        selection.selectAllChildren(code)
        copy.textContent = "Code selected · copy manually"
      }
    }
    details.append(copy,code)
  }
}

function render(event) {
  const page = menu.find(link => link.hash === location.hash)
  const tool = location.hash === "#radial"
  appearance.hidden = true
  trigger.setAttribute("aria-expanded","false")
  if (!tool && !calculator.hidden) calculator.dispatchEvent(new Event("leave"))
  calculator.hidden = !tool
  details.hidden = tool
  document.title = tool ? "Radial Follow Smoothing / DIAMUX" : "DIAMUX"
  if (event) window.scrollTo(0,0)
  nav.hidden = Boolean(page)
  panel.hidden = !page
  details.replaceChildren()
  if (!page) {
    revealRows(nav,timing.rain,Boolean(event))
    // Restoring focus is navigation, not a request for a new preview.
    restoringFocus = true
    if (keyboard && lastPage) lastPage.focus({preventScroll:true})
    restoringFocus = false
    showDiamond()
    return
  }
  lastPage = page
  if (!tool) figures.show(page.hash.slice(1))
  const headingText = tool ? "Radial Follow" : page.getAttribute("aria-label")
  title.setAttribute("aria-label",headingText)
  title.textContent = headingText
  decodeLabel(title.firstChild,headingText)
  title.prepend(page.querySelector(".ascii-icon").cloneNode(true))
  if (tool) {
    openRadial()
    showRadialFigure()
    revealRows(calculator)
  } else if (page.hash === "#socials") {
    profile.socials.forEach(item => addRow(...item))
  } else if (page.hash === "#gear") {
    profile.gear.forEach(item => addRow(...item))
    addRow("Gearz", "Full profile", profile.gearz)
  } else if (page.hash === "#osu") {
    showOsu(event?.oldURL?.endsWith("#radial"))
  } else {
    const game = profile.cs2
    addRow("Resolution", game.resolution)
    addRow("Display", game.scaling)
    addRow("Sensitivity", game.sensitivity)
    addRow("DPI", game.dpi)
    addRow("eDPI", game.dpi * game.sensitivity)
    addRow("Polling rate", game.pollingRate + " Hz")
  }
  if (!tool) revealRows(details)
  if (event) title.focus({preventScroll:true})
}
window.addEventListener("hashchange", render)
render()

document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  keyboard = true
  if (!appearance.hidden) {
    if (event.key === "Escape") toggleAppearance(false)
    return
  }
  if (location.hash === "#radial") {
    if (event.key === "Escape") location.hash = ""
    return
  }
  if (event.key === "Escape") {
    if (nav.hidden) location.hash = ""
    else {
      if (nav.contains(document.activeElement)) document.activeElement.blur()
      figures.show("diamond")
    }
  }
  if (!["ArrowDown","ArrowUp"].includes(event.key)) return
  event.preventDefault()
  const links = nav.hidden ? [...panel.querySelectorAll("a,button")].filter(el=>el.getClientRects().length) : menu
  const index = links.indexOf(document.activeElement)
  const step = event.key === "ArrowDown" ? 1 : -1
  const next = index < 0 ? (step === 1 ? 0 : links.length-1) : (index+step+links.length)%links.length
  links[next].focus()
})

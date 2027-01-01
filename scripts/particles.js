const asciiSymbols = ".:;+*#%@$&/\\|=~<>[]{}^!?01Xx"
function randomGlyphs(count) {
  let text = ""
  while (count--) text += asciiSymbols[Math.floor(Math.random()*asciiSymbols.length)]
  return text
}

// One bounded set of glyphs per surface. Never sample text from input fields.
function asciiEmitter(host,limit=20) {
  const pool = []
  let cursor = 0
  return function emit(x,y,dx,dy,duration=.44,inward=false,swirl=false) {
    let node = pool[cursor]
    if (!node) {
      node = document.createElement("i")
      node.className = "spark"
      node.setAttribute("aria-hidden","true")
      host.append(node)
      pool.push(node)
    }
    const seed = Math.floor(Math.random()*asciiSymbols.length)
    cursor = (cursor+1)%limit
    gsap.killTweensOf(node)
    node.textContent = asciiSymbols[seed]
    gsap.fromTo(node,{left:x+"%",top:y+"%",x:inward ? dx : 0,y:inward ? dy : 0,opacity:1},{
      x:inward ? 0 : dx,y:inward ? 0 : dy,duration,ease:inward ? "power2.in" : "power2.out",
      onUpdate() {
        const t = this.progress()
        if (swirl) {
          const angle = t*3
          const u = Math.sin(angle), v = Math.cos(angle)
          gsap.set(node,{x:t*(dx*v-dy*u),y:t*(dy*v+dx*u)})
        }
        node.textContent = t>.76 ? "." : t>.54 ? ":" : t>.32 ? "+" : asciiSymbols[(seed+Math.floor(t*13))%asciiSymbols.length]
        node.style.opacity = Math.min(1,(1-t)*2)
      },
      onComplete(){ node.textContent = ""; node.style.opacity = 0 }
    })
  }
}

// Measure only dummy glyphs. Never duplicate license text in the DOM or canvas.
function caretPercent(field) {
  const style = getComputedStyle(field)
  const measure = document.createElement("span")
  measure.setAttribute("aria-hidden","true")
  Object.assign(measure.style,{position:"absolute",visibility:"hidden",whiteSpace:"pre",
    font:style.font,letterSpacing:style.letterSpacing,webkitTextSecurity:style.webkitTextSecurity})
  const glyph = field.type==="password" && !style.webkitTextSecurity ? "•" : "X"
  measure.textContent = glyph.repeat(field.selectionStart)
  field.parentElement.append(measure)
  const x = field.clientLeft+parseFloat(style.paddingLeft)+measure.getBoundingClientRect().width-field.scrollLeft
  measure.remove()
  return Math.max(2,Math.min(98,100*x/field.offsetWidth))
}

// The only inputs to this decoration are geometry, length and speed.
function keyRain(host,x,length,energy,up,wave) {
  const count = 1+Math.floor(length/4+energy*3)
  let layer = host.querySelector(".key-rain")
  if (!layer) {
    layer = document.createElement("span")
    layer.className = "key-rain"
    layer.setAttribute("aria-hidden","true")
    host.append(layer)
  }
  const field = host.querySelector("input")
  const room = (100-x)*host.clientWidth/100
  const overText = wave || room<count*9+8 || field.selectionStart<field.value.length
  layer.classList.toggle("over-text",overText)
  const old = host.querySelectorAll(".key-drop")
  for (let i=0;i<old.length+count-18;i++) old[i].remove()
  for (let i=0;i<count;i++) {
    const drop = document.createElement("i")
    drop.className = "key-drop"
    drop.setAttribute("aria-hidden","true")
    const offset = (room<count*9+8 ? -1 : 1)*(8+i*9+Math.random()*2)
    const position = wave ? (i+.5)*100/count : x+offset*100/host.clientWidth
    drop.style.left = Math.max(2,Math.min(98,position))+"%"
    const head = document.createElement("b")
    head.textContent = randomGlyphs(1)
    const tail = [...randomGlyphs(1+Math.floor(length/10))].join("\n")
    if (up) {
      drop.classList.add("up")
      drop.append(head,"\n",tail)
    } else drop.append(tail,"\n",head)
    layer.append(drop)
    const distance = (up ? -1 : 1)*(32+Math.random()*7)
    const peak = .5+length*.013
    const effect = drop.animate([
      {transform:"translateY("+(-distance)+"px)",opacity:0},
      {opacity:peak,offset:.24},
      {opacity:peak,offset:.62},
      {transform:"translateY("+distance+"px)",opacity:0}
    ],{duration:310+length*4+Math.random()*56,delay:i*(wave ? 14 : 9),easing:"cubic-bezier(.27,.2,.6,1)",fill:"both"})
    effect.onfinish = ()=>drop.remove()
  }
}

function keyFeedback(host,emit) {
  let last = -Infinity, energy = 0, recent = [], lastBurst = -Infinity
  const field = host.querySelector("input")
  let pending
  return function respond(length,change,full=false,action="type") {
    if (!preferences.motion || reduced.matches || document.hidden) return
    const now = performance.now()
    energy = clickEnergy(energy,now-last)
    last = now
    if (action==="repeat" && now-lastBurst<95) return
    cancelAnimationFrame(pending)
    if (action==="copy") return copyWave(host)
    if (action==="error") return recoil(host,4,-1)
    pending = requestAnimationFrame(()=>{
      if (!field.offsetWidth || !motionEnabled()) return
      const x = caretPercent(field)
      keyRain(host,x,length,energy,change<0,action==="paste" || full)
      if (full || action==="paste") return
      for (let i=0;i<2+Math.round(energy*3);i++) {
        const side = i%2 ? -1 : 1
        emit(x,50+side*29,(Math.random()-.5)*10,side*(4+Math.random()*8),.19,change<0)
      }
    })
    if (action==="paste") pasteWave(host)
    if (full) {
      // Repeated keydown may run faster than a frame. Let each pattern develop.
      lastBurst = now
      const options = ["wave","spiral","fan","split","rain"].filter(mode=>!recent.includes(mode))
      const mode = options[Math.floor(Math.random()*options.length)]
      recent = [mode,recent[0]]
      keyBurst(host,emit,mode,energy,action)
      return
    }
    if (action==="paste") return
    const force = change<0 ? 1 : length && length%5===0 ? 2 : .65+energy*1.1
    recoil(host,force,change<0 ? -1 : 1)
  }
}

function keyBurst(host,emit,mode,energy,action) {
  if (!preferences.motion || reduced.matches) return
  const width = host.offsetWidth
  host.classList.add("impact")
  host.dataset.pattern = mode
  recoil(host,action==="repeat" ? 2+energy*1.8 : 3.8,action==="paste" ? -1 : 1,action==="paste")
  const count = width<380 ? 18 : 26
  for (let i=0;i<count;i++) {
    const x = 5+90*(i+.5)/count
    const side = i%2 ? 1 : -1
    let dx = (Math.random()-.5)*18, dy = side*(7+Math.random()*9)
    if (mode==="wave") dy = side*(10+6*Math.sin(x*.15))
    if (mode==="fan") dx = (x-50)*.65
    if (mode==="split") dx = Math.sign(x-50)*16
    if (mode==="rain") { dx = 0; dy = 8+Math.random()*10 }
    emit(mode==="fan" ? 50 : x,50+side*34,dx,dy,.26+Math.random()*.16,action==="paste",mode==="spiral")
  }
}
// Short recoil moves the drawing, never its hit target or its layout.
const impulses = new Map()
function recoil(target,force=1,direction=0,vertical=false) {
  if (!document.documentElement.classList.contains("motion") || document.hidden) return
  const previous = impulses.get(target)
  previous?.cancel()
  const dx = (direction || (Math.random()<.5 ? -1 : 1))*force
  const frames = [[1,.22],[-.66,-.32],[.36,.18],[-.16,-.08],[.06,0],[0,0]]
  const effect = target.animate(frames.map(([x,y])=>({
    translate:(vertical ? force*y : dx*x)+"px "+(vertical ? dx*x : force*y)+"px"
  })),{duration:112+force*18,easing:"ease-out"})
  impulses.set(target,effect)
  effect.onfinish = ()=>{ if (impulses.get(target)===effect) impulses.delete(target) }
}
document.addEventListener("diamux-motion",()=>{
  for (const effect of impulses.values()) effect.cancel()
  impulses.clear()
})

// Scale up on short gaps, with a ceiling even for simultaneous buttons.
function clickEnergy(previous,interval) {
  const speed = Math.max(0,Math.min(1,(350-interval)/300))
  return Math.min(1,speed*(.46+.76*previous))
}

function scatterAt(emit,x,y,energy) {
  const count = 6+Math.round(energy*16)
  for (let i=0;i<count;i++) {
    const angle = Math.PI*2*(i+Math.random())/count
    const distance = (20+energy*60)*(.5+Math.random()*.6)
    emit(x,y,distance*Math.cos(angle),distance*(Math.sin(angle)-.18),.25+energy*.16+Math.random()*.11)
  }
}

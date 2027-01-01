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
    const seed = cursor
    cursor = (cursor+1)%limit
    gsap.killTweensOf(node)
    const symbols = "#%*@/+x="
    node.textContent = symbols[seed%8]
    gsap.fromTo(node,{left:x+"%",top:y+"%",x:inward ? dx : 0,y:inward ? dy : 0,opacity:1},{
      x:inward ? 0 : dx,y:inward ? 0 : dy,duration,ease:inward ? "power2.in" : "power2.out",
      onUpdate() {
        const t = this.progress()
        if (swirl) {
          const angle = t*3
          const u = Math.sin(angle), v = Math.cos(angle)
          gsap.set(node,{x:t*(dx*v-dy*u),y:t*(dy*v+dx*u)})
        }
        node.textContent = t>.76 ? "." : t>.54 ? ":" : t>.32 ? "+" : symbols[(seed+Math.floor(t*13))%8]
        node.style.opacity = Math.min(1,(1-t)*2)
      },
      onComplete(){ node.textContent = ""; node.style.opacity = 0 }
    })
  }
}

function keyFeedback(host,emit) {
  let last = -Infinity, energy = 0, recent = [], lastBurst = -Infinity
  return function respond(length,change,full=false) {
    if (!preferences.motion || reduced.matches || document.hidden) return
    const now = performance.now()
    energy = clickEnergy(energy,now-last)
    last = now
    if (full) {
      // Repeated keydown may run faster than a frame. Let each pattern develop.
      if (now-lastBurst<95) return
      lastBurst = now
      const options = ["wave","spiral","fan","split","rain"].filter(mode=>!recent.includes(mode))
      const mode = options[Math.floor(Math.random()*options.length)]
      recent = [mode,recent[0]]
      keyBurst(host,emit,mode,energy)
      return
    }
    const x = 5+90*length/25
    const count = 2+Math.round(energy*5)
    for (let i=0;i<count;i++) {
      const side = i%2 ? -1 : 1
      emit(x,50+side*41,(Math.random()-.5)*24,side*(7+energy*14+Math.random()*6),.26,change<0)
    }
  }
}

function keyBurst(host,emit,mode,energy) {
  if (!preferences.motion || reduced.matches) return
  const width = host.offsetWidth
  host.classList.add("impact")
  host.dataset.pattern = mode
  recoil(host,1.8+energy*1.6)
  const count = width<380 ? 18 : 26
  for (let i=0;i<count;i++) {
    const x = 5+90*(i+.5)/count
    const side = i%2 ? 1 : -1
    const nearLabel = side<0 ? x<23 || x>70 : x<70
    const distance = nearLabel ? 10+Math.random()*6 : 16+Math.random()*26
    const power = .92+energy*.48
    let dx = (Math.random()-.5)*30, dy = side*distance
    if (mode==="wave") dy = side*(8+9*(1+Math.sin(x*.15)))
    if (mode==="fan") dx = (x-50)*.86
    if (mode==="split") dx = Math.sign(x-50)*28
    if (mode==="rain") { dx = 0; dy = 14+Math.random()*23 }
    emit(mode==="fan" ? 50 : x,50+side*40,dx*power,dy*power,.34+Math.random()*.25,false,mode==="spiral")
  }
}
// Short recoil moves the drawing, never its hit target or its layout.
const impulses = new Map()
function recoil(target,force=1) {
  if (!document.documentElement.classList.contains("motion") || document.hidden) return
  const previous = impulses.get(target)
  previous?.cancel()
  const dx = (Math.random()<.5 ? -1 : 1)*force
  const effect = target.animate([[-1,.3],[.86,-.56],[-.56,.36],[.24,-.14],[0,0]].map(([x,y])=>({
    translate:(dx*x)+"px "+(force*y)+"px"
  })),{duration:148,easing:"linear"})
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

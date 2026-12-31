// One bounded set of glyphs per surface. Never sample text from input fields.
function asciiEmitter(host,limit=20) {
  const pool = []
  let cursor = 0
  return function emit(x,y,dx,dy,duration=.44) {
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
    gsap.fromTo(node,{left:x+"%",top:y+"%",x:0,y:0,opacity:1},{
      x:dx,y:dy,duration,ease:"power2.out",
      onUpdate() {
        const t = this.progress()
        node.textContent = t>.76 ? "." : t>.54 ? ":" : t>.32 ? "+" : symbols[(seed+Math.floor(t*13))%8]
        node.style.opacity = Math.min(1,(1-t)*2)
      },
      onComplete(){ node.textContent = ""; node.style.opacity = 0 }
    })
  }
}

function keyBurst(host,emit) {
  if (!preferences.motion || reduced.matches) return
  const width = host.offsetWidth
  host.classList.add("impact")
  recoil(host,2.7)
  const count = width<380 ? 18 : 26
  for (let i=0;i<count;i++) {
    const x = 5+90*(i+.5)/count
    const side = i%2 ? 1 : -1
    const nearLabel = side<0 ? x<23 || x>70 : x<70
    const distance = nearLabel ? 10+Math.random()*6 : 16+Math.random()*26
    emit(x,50+side*40,(Math.random()-.5)*30,side*distance,.34+Math.random()*.25)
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

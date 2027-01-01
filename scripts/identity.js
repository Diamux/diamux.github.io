const logo = document.querySelector("#home h1 span")
const heading = logo.parentElement

// The white wordmark stays painted. Only the accent cells are animated.
function animateIdentity() {
  const lines = logo.textContent.split("\n")
  const cols = Math.max(...lines.map(line=>line.length))
  const ink = document.createElement("span")
  ink.className = "ascii logo-ink"
  ink.setAttribute("aria-hidden","true")
  heading.append(ink)
  const emit = asciiEmitter(heading,8)
  const active = () => document.documentElement.classList.contains("motion") && !document.hidden
  let idle, lastMove = -Infinity
  function clear() {
    gsap.killTweensOf(ink)
    ink.classList.remove("gradient","soft")
    ink.textContent = ""
  }
  function paint(cell,opacity,duration) {
    clear()
    ink.textContent = lines.map((line,y)=>line.replace(/./g,(_,x)=>cell(x,y))).join("\n")
    gsap.fromTo(ink,{opacity},{opacity:0,duration,ease:"power1.inOut",onComplete:clear})
  }
  function shimmer(soft=false) {
    if (!active() || !heading.clientWidth) return
    clear()
    ink.textContent = logo.textContent
    ink.classList.add("gradient")
    ink.classList.toggle("soft",soft)
    gsap.fromTo(ink,{"--light":"-26%",opacity:1},{"--light":"126%",duration:soft ? 1.4 : .96,ease:"sine.inOut",onComplete:clear})
  }
  function disturb(event) {
    if (!active() || !document.documentElement.classList.contains("cursor")) return
    const now = performance.now()
    const click = event.type==="pointerdown"
    if (!click && now-lastMove<30) return
    const rect = logo.getBoundingClientRect()
    const x = (event.clientX-rect.left)/rect.width
    const y = (event.clientY-rect.top)/rect.height
    const radius = click ? 8 : 6
    paint((c,r)=>{
      const d = Math.hypot(c-x*cols,(r-y*lines.length)*1.5)
      if (d>=radius) return " "
      const shift = Math.round((1-d/radius)*Math.sin(r*1.4+x*12)*(click ? 5 : 2))
      if (lines[r][c+shift]!=="#") return " "
      return "@#%*+"[Math.floor(d*5/radius)]
    },.94,.34)
    if (click || now-lastMove>52) {
      for (let i=0;i<(click ? 7 : 3);i++) {
        const angle = Math.random()*Math.PI*2
        emit(100*x,100*y,Math.cos(angle)*22,Math.sin(angle)*23,.3)
      }
    }
    lastMove = now
  }
  heading.addEventListener("pointermove",disturb)
  heading.addEventListener("pointerdown",disturb)
  function schedule() {
    clearInterval(idle)
    clear()
    if (active()) idle = setInterval(()=>{
      if (!heading.matches(":hover") && performance.now()-lastMove>5000) shimmer(true)
    },17000)
  }
  document.addEventListener("visibilitychange",schedule)
  document.addEventListener("diamux-motion",schedule)
  document.addEventListener("diamux-theme",()=>shimmer())
  schedule()
  shimmer()
}

const clock = document.querySelector("time")
const polishTime = new Intl.DateTimeFormat("pl-PL", {timeZone:"Europe/Warsaw", timeStyle:"medium"})
function tick() { clock.textContent = polishTime.format(new Date()) }
tick()
setInterval(tick, 1000)

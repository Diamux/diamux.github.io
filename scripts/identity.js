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
  function displace(x,y,click) {
    clear()
    const radius = click ? 8 : 6
    function draw(force) {
      ink.textContent = lines.map((line,r)=>line.replace(/./g,(_,c)=>{
        const dx = c-x*cols, dy = r-y*lines.length
        const d = Math.hypot(dx,dy*1.5)
        if (d>=radius) return " "
        const pull = (1-d/radius)*force*(click ? 4 : 2)
        const row = r-Math.round(Math.sign(dy)*pull*.55)
        const col = c-Math.round(Math.sign(dx)*pull)
        if (lines[row]?.[col]!=="#") return " "
        return pull<.5 ? "#" : "@%*+"[Math.floor(d*4/radius)]
      })).join("\n")
    }
    draw(1)
    gsap.fromTo(ink,{opacity:1},{opacity:0,duration:.4,ease:"steps(8)",
      onUpdate(){ draw(1-this.ratio) },onComplete:clear})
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
    displace(x,y,click)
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

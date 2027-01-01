// Each function returns the brightness of one ASCII character, or 0 for empty space.
function globe(x, y, t, pointer={}) {
  const r = Math.hypot(x,y)
  if (r > 1) return 0
  const z = Math.sqrt(1-r*r)
  if (pointer.beacon>0) {
    const distance = Math.hypot(x-pointer.bx,y-pointer.by)
    if (distance<.055 || Math.abs(distance-.42*(1-pointer.beacon))<.029) return pointer.beacon
  }
  if (pointer.brush?.power) {
    const {x:cx,y:cy,power} = pointer.brush
    const lens = .56*power*Math.exp(-12*((x-cx)**2+(y-cy)**2))
    x += (cx-x)*lens
    y += (cy-y)*lens
  }
  const latitude = Math.asin(Math.max(-1,Math.min(1,.94*y - .341*z)))
  const longitude = Math.atan2(x, .341*y + .94*z) + t*.38
  const meridian = Math.abs(Math.sin(longitude*8))*Math.cos(latitude)
  const parallel = Math.abs(Math.sin(latitude*6))
  const distance = Math.min(1-r, meridian/8, parallel/6)
  const line = Math.max(0, 1-distance*23)
  return .06 + .1*z + line*(.68+.16*z)
}

function mouse(x, y, t, controls = {}) {
  const u = Math.abs(x)
  const radius = Math.pow((u/.59)**2.6 + Math.abs(y)**2.65, 1/2.6)
  if (radius > 1) return 0
  if (radius > .95) return .94
  const wheel = (u/.085)**4 + ((y+.55)/.2)**4
  if (wheel < 1) {
    if (controls.down & 4) return 1
    const base = controls.hover === "wheel" ? .75 : .55
    return base+.25*Math.sin(y*48-(controls.scroll || 0))
  }
  if (wheel < 5 || (u<.033 && y<-.22)) return 0
  const seam = y+.22-.28*u
  if (Math.abs(seam) < .032) return 0
  const side = x < 0 ? "left" : "right"
  if (seam<0 && (controls.down & (x<0 ? 1 : 2))) return 1
  if (seam<0 && controls.hover === side) return .78+.08*Math.cos(8*y)
  if (Math.abs(u+Math.abs(y-.47)-.13)<.03) return 1
  const shine = Math.exp(-14*(x+.22+.13*Math.sin(t))**2)
  return .14 + .35*shine + (seam<0 ? .21 : 0)
}

function crosshair(x, y, t, pointer={}) {
  const kick = pointer.kick || 0
  y += kick*.13
  const r = Math.hypot(x,y)
  const axis = Math.min(Math.abs(x),Math.abs(y))
  const pulse = .5+.5*Math.cos(t*2.7)
  if (r < .047) return 1
  if (axis < .051 && r>.13+.055*pulse+.19*kick && r<.52+.19*kick) return 1
  if (axis < .022 && r>.58 && r<1.04) return .92
  if (Math.abs(r-.79)<.019 && axis>.105) return .76
  if (r>.85 && r<.95 && Math.abs(Math.sin(16*Math.atan2(x,y)))<.24) return .63
  if (Math.abs(r-.64)<.024 && axis>.35) return .4+.5*pulse
  return 0
}

// Match points in scanline order. More populated shapes split or merge glyphs.
function morph(from, to, progress, calm = false, shape = "") {
  if (!from.length || !to.length || progress >= 1) return to
  const count = Math.max(from.length,to.length)
  const points = []
  for (let i=0; i<count; i++) {
    const a = from[Math.floor(i*from.length/count)]
    const b = to[Math.floor(i*to.length/count)]
    const delay = shape==="radial" ? .28*i/count : .14*(1+Math.sin(i*17))
    const p = Math.min(1,Math.max(0,(progress-delay)/.72))
    const mix = p*p*(3-2*p)
    const arc = calm ? 0 : 4*mix*(1-mix)
    const twist = shape==="socials" ? b.y*.34 : shape==="diamond" ? a.x*.24 : 0
    points.push({
      x:a.x+(b.x-a.x)*mix+arc*(5*Math.sin(i*11)+twist),
      y:a.y+(b.y-a.y)*mix+arc*(5*Math.cos(i*13)+(shape==="locked" ? -9 : 0)),
      light:a.light+(b.light-a.light)*mix+arc*.18,
      glyph:arc>.25 && i%3===0 ? ".:+*#%/="[(i+Math.floor(p*14))%8] : undefined
    })
  }
  return points
}

// A rotating audio-style dial previews the glyph density, colour and motion.
function dial(x,y,t,pointer={x:0}) {
  const r = Math.hypot(x,y), angle = Math.atan2(y,x)+pointer.x*.7
  if (r>1.02) return 0
  const phase = angle+t*.55
  if (r>.875) {
    const major = Math.cos(12*angle)>.93
    if (Math.cos(60*angle)<.47 || (!major && r>.945)) return 0
    return major ? .96 : .5+.37*Math.sin(phase*3)
  }
  if (r>.81) return 0
  const wave = .59+.12*Math.sin(phase*6+t)+.055*Math.cos(phase*13-t*2)
  if (r>.36 && r<wave && Math.cos(66*angle)>.02) return .24+.74*(r-.36)/(wave-.36)
  if (Math.abs(r-.29)<.023 || Math.abs(r-.795)<.015) return .8
  if (r<.215 && Math.abs(Math.sin(phase*4))*r<.093) return 1
  return 0
}

function createFigures(canvas) {
  const shapes = {socials:globe,gear:mouse,cs2:crosshair,osu:hitCircle,radial:tablet,appearance:dial,locked:padlock}
  const labels = {diamond:"Diamond",socials:"Globe",gear:"Mouse",cs2:"Crosshair",osu:"Hit circle",radial:"Pen tablet",appearance:"ASCII dial",locked:"License"}
  const caption = document.querySelectorAll("figcaption span")
  const transition = {progress:1}
  const pointer = {x:0,y:0,pulse:0,groups:0,open:0}
  const area = tabletArea(100,56.25)
  pointer.area = {...area}
  let name = "diamond", time = 0, last = performance.now()
  let moving = true, interactive = true, points = [], source = [], target
  let rotation = 0, dragStart = null, lastGrid = ""
  const controls = {hover:null,down:0,scroll:0}
  let beatTime = 0, impact = null
  let lastTap = -Infinity, shakeStart = -Infinity
  let taps = 0, combo = 0, firstFrame = true, introStart = -Infinity
  const fractures = []
  const trail = []
  const brush = pointer.brush = {x:0,y:0,power:0}
  let gem, goal = 0
  const ripples = []

  function sample(cols,rows) {
    const grid = new Float32Array(cols*rows)
    if (name === "diamond") {
      const angle = .23+time*.14+pointer.x*.45
      const depths = drawDiamond(cols,rows,1,angle,grid)
      gem = {depths,angle,rows,cols,scale:rows*.43,size:cols*.46}
    }
    const result = []
    const clock = name==="osu" ? beatTime : time + (name==="socials" ? rotation : 0)
    const state = name==="gear" ? controls : name==="osu" ? impact : pointer
    if (name==="radial") pointer.pose = penPose(clock,pointer)
    const offsetX = name === "cs2" ? pointer.x*cols*.06 : 0
    const offsetY = name === "cs2" ? pointer.y*rows*.04 : 0
    for (let i=0; i<grid.length; i++) {
      const x = i%cols - Math.floor(cols/2)
      const y = Math.floor(i/cols) - Math.floor(rows/2)
      const light = name === "diamond" ? grid[i] : shapes[name](
        (x-offsetX)/(rows*.43),(y-offsetY)/(rows*.43),clock,state)
      if (light) result.push({x,y,light})
    }
    return result
  }

  function frame(cols,rows) {
    const now = performance.now()
    if (impact && now-impact.start>=impact.duration*1000) clearScore()
    const delta = Math.min(.07,(now-last)/1000)
    last = now
    if (lastGrid !== cols+"x"+rows) {
      lastGrid = cols+"x"+rows
      finish()
    }
    if (transition.progress < 1) {
      target ??= sample(cols,rows)
      points = morph(source,target,transition.progress,reduced.matches,name)
    } else {
      if (moving) {
        time += delta
        if (name === "osu") {
          beatTime += delta
        }
      }
      points = sample(cols,rows)
    }
    if (firstFrame) {
      firstFrame = false
      if (moving && name==="diamond") introStart = now
    }
    if (moving && name==="diamond") {
      const progress = (now-introStart)/(timing.assemble*1000)
      if (progress<1) assembleDiamond(points,rows,progress)
      if (gem && (fractures.length || trail.length)) shadeDiamond(points,gem,fractures,trail,now)
    }
    // Impacts sit on top of the morph. A new click never waits for a tween.
    if (impact) scoreEffect(points,impact.score,rows,(now-impact.start)/1000,impact.duration)
    if (name==="osu" && moving && !reduced.matches) {
      const shift = shakeOffset(now-shakeStart,rows)
      if (shift) for (const point of points) point.x+=shift
    }
    for (let i=ripples.length-1;i>=0;i--) {
      const {x,y,start} = ripples[i]
      const age = (now-start)/280
      if (age>=1) { ripples.splice(i,1); continue }
      const r = .06+.34*(1-(1-age)**2)
      for (let j=0;j<20;j++) {
        const angle = j*Math.PI/10
        points.push({x:(x+r*Math.cos(angle))*rows*.43, y:(y+r*Math.sin(angle))*rows*.43,
          light:1-age,glyph:age<.45 ? "+" : "."})
      }
    }
    return points
  }

  function finish() {
    gsap.killTweensOf(transition)
    transition.progress = 1
    source = []
    target = null
  }

  const renderer = createRenderer(canvas, frame)
  const stage = canvas.parentElement
  const feedback = stage.querySelector("output")
  const counter = document.createElement("span")
  counter.className = "combo"
  counter.setAttribute("aria-hidden","true")
  stage.append(counter)
  stage.dataset.shape = name
  function resetEffects() {
    introStart = -Infinity
    fractures.length = trail.length = 0
    gsap.killTweensOf(brush)
    brush.power = 0
    pointer.kick = pointer.beacon = pointer.crack = 0
    combo = 0
    counter.textContent = ""
    const actions = {gear:"Test mouse buttons and wheel",osu:"Hit when the rings meet",
      diamond:"Crack diamond",cs2:"Test crosshair recoil"}
    if (actions[name] && (name==="osu" || (interactive && (moving || name==="gear")))) {
      stage.tabIndex = 0
      stage.setAttribute("role","button")
      stage.setAttribute("aria-label",actions[name])
    } else {
      stage.removeAttribute("tabindex")
      stage.removeAttribute("role")
      stage.removeAttribute("aria-label")
    }
  }
  function strike(point,id) {
    if (!interactive || !moving || !["diamond","cs2"].includes(name)) return
    if (name==="diamond") {
      if (!gem) return
      const now = performance.now()
      const last = fractures.at(-1)
      const cut = cutDiamond(gem,point,id,now,last && now-last.start<460 ? last : null)
      if (!cut) return
      introStart = -Infinity
      if (fractures.length>=12) fractures.shift()
      fractures.push(cut)
    } else {
      gsap.fromTo(pointer,{kick:1},{kick:0,duration:.32,overwrite:"auto"})
    }
    tap(point.x,point.y)
    return true
  }

  function tap(x,y) {
    caption[1].textContent = labels[name]+" x"+(++taps)
    if (name!=="gear" && name!=="diamond" && moving && !reduced.matches) {
      if (ripples.length>=8) ripples.shift()
      ripples.push({x,y,start:performance.now()})
    }
  }

  function clearScore() {
    impact = null
    feedback.classList.remove("scored")
    feedback.textContent = ""
  }

  function hit() {
    if (!moving) {
      feedback.textContent = "Paused"
      return
    }
    const now = performance.now()
    const result = judgeTap(lastTap,now,beatTime)
    lastTap = now
    tap(0,0)
    if (!result) {
      shakeStart = now
      stage.dataset.hit = "locked"
      renderer.refresh()
      return
    }
    shakeStart = -Infinity
    impact = result
    combo = result.score==="MISS" ? 0 : combo+1
    counter.textContent = combo ? combo+"x" : ""
    stage.dataset.hit = result.score
    feedback.classList.add("scored")
    feedback.textContent = result.score+(combo ? " · combo "+combo : "")
    renderer.refresh()
  }

  // The renderer uses square cells and a radius of 43% of the stage height.
  function localPoint(event) {
    const rect = stage.getBoundingClientRect()
    return {
      x:((event.clientX-rect.left)/rect.width-.5)*1.15/.43,
      y:((event.clientY-rect.top)/rect.height-.5)/.43
    }
  }
  function mousePart({x,y}) {
    if (Math.abs(x)<.16 && Math.abs(y+.55)<.29) return "wheel"
    if (Math.abs(x)>.59 || y < -1 || y > -.22 + .28*Math.abs(x)) return null
    return x<0 ? "left" : "right"
  }
  const contacts = new Map()
  const buttons = {left:1,right:2,wheel:4}
  const emitMouse = asciiEmitter(stage,72)
  let lastClick = -Infinity, energy = 0
  function clickPart(bit,point) {
    const x = point?.x ?? (bit===4 ? 0 : bit===1 ? -.27 : .27)
    const y = point?.y ?? -.55
    tap(x,y)
    if (!moving || reduced.matches) return
    const now = performance.now()
    energy = clickEnergy(energy,now-lastClick)
    lastClick = now
    scatterAt(emitMouse,50+x*43/1.15,50+y*43,energy)
    // WebGL can be replaced by a 2D canvas during the session.
    if (energy>0) recoil(stage.querySelector("canvas"),.45+energy*3.1)
  }
  function syncButtons() {
    controls.down = 0
    for (const contact of contacts.values()) controls.down |= contact.mask
    if (controls.down) stage.dataset.buttons = String(controls.down)
    else delete stage.dataset.buttons
    renderer.refresh()
  }
  // Pointer Events report extra buttons in a chord through pointermove.
  // A single primary pointer can still operate any drawn mouse part.
  function updateButtons(event,point) {
    const raw = event.buttons & 7
    const contact = contacts.get(event.pointerId) || {raw:0,part:buttons[mousePart(point)] || 1}
    if (raw & 6) contact.part = 1
    const added = raw & ~contact.raw
    for (const bit of [1,2,4]) {
      if (added & bit) clickPart(bit===1 ? contact.part : bit,point)
    }
    contact.raw = raw
    contact.mask = (raw & 6) | (raw & 1 ? contact.part : 0)
    if (contact.mask & 4) {
      if (contact.y!=null && Math.abs(point.y-contact.y)>.025) {
        scroll((point.y-contact.y)*50)
        contact.y = point.y
      }
      contact.y ??= point.y
    } else contact.y = null
    contacts.set(event.pointerId,contact)
    syncButtons()
  }
  function release(event) {
    dragStart = null
    for (const hit of fractures) {
      if (!event || hit.id===event.pointerId) hit.end ??= performance.now()
    }
    if (event) contacts.delete(event.pointerId)
    else contacts.clear()
    syncButtons()
  }
  window.addEventListener("blur",()=>release())
  document.addEventListener("visibilitychange",()=>{ if (document.hidden) release() })
  function scroll(delta) {
    if (!moving) return
    gsap.to(controls,{scroll:controls.scroll+delta,duration:timing.scroll,ease:"power2.out",overwrite:true})
  }
  function brushAt(event,point) {
    if (!moving) return
    if (name==="diamond" && gem) {
      if (!Number.isFinite(gem.depths[gemCell(gem,point.x,point.y)])) return
      const now = performance.now()
      if (trail.length>=6) trail.shift()
      trail.push({...point,start:now})
      const last = fractures.at(-1)
      if (!(event.buttons&1) || !last || last.end!==undefined || last.id!==event.pointerId) return
      if (Math.hypot(last.point.x-point.x,last.point.y-point.y)<.085) return
      const cut = cutDiamond(gem,point,event.pointerId,now,last,true)
      if (fractures.length>=12) fractures.shift()
      fractures.push(cut)
    } else if (["radial","socials","locked"].includes(name)) {
      Object.assign(brush,point)
      gsap.killTweensOf(brush)
      gsap.to(brush,{power:1,duration:.09})
      gsap.to(brush,{power:0,delay:.32,duration:.64})
    }
  }
  stage.onpointermove = event => {
    if (!interactive) return
    if (name === "gear") {
      const point = localPoint(event)
      controls.hover = mousePart(point)
      if (contacts.has(event.pointerId)) updateButtons(event,point)
      else renderer.refresh()
      return
    }
    if (!moving) return
    brushAt(event,localPoint(event))
    const rect = stage.getBoundingClientRect()
    const x = 2*(event.clientX-rect.left)/rect.width-1
    const y = 2*(event.clientY-rect.top)/rect.height-1
    if (dragStart !== null) rotation = dragStart+x*5
    gsap.to(pointer,{x,y,duration:timing.follow,overwrite:"auto"})
  }
  stage.onpointerdown = event => {
    const point = localPoint(event)
    if (name === "osu") {
      if (event.button===0 && Math.hypot(point.x,point.y)<=.65) hit()
      return
    }
    if (!interactive) return
    if (name!=="diamond") brushAt(event,point)
    if (event.button===0 && (name==="diamond" || name==="cs2")) {
      if (strike(point,event.pointerId)) stage.setPointerCapture(event.pointerId)
      return
    }
    if (name === "gear") {
      if (event.button===1 || mousePart(point)==="wheel") event.preventDefault()
      updateButtons(event,point)
    }
    else if (name === "socials" && moving) dragStart = rotation-(2*event.offsetX/stage.clientWidth-1)*5
    else return
    stage.setPointerCapture(event.pointerId)
  }
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = release
  stage.onpointerleave = () => {
    controls.hover = null
    renderer.refresh()
    gsap.to(pointer,{x:0,y:0,duration:timing.returnHome,overwrite:"auto"})
  }
  stage.oncontextmenu = stage.onauxclick = event => {
    if (name==="gear" && interactive) event.preventDefault()
  }
  stage.addEventListener("wheel",event => {
    if (name!=="gear" || !interactive || !moving || event.ctrlKey || !event.deltaY) return
    event.preventDefault()
    scroll(Math.sign(event.deltaY)*9)
  },{passive:false})
  stage.onkeydown = event => {
    if (!["Enter"," "].includes(event.key)) return
    event.preventDefault()
    if (event.repeat) return
    strike({x:0,y:0},"keyboard")
    if (name==="osu") hit()
    if (name==="gear" && interactive) { clickPart(1); renderer.refresh() }
  }

  stage.onkeyup = event => {
    if (event.key==="Enter" || event.key===" ") release({pointerId:"keyboard"})
  }
  stage.onblur = () => release({pointerId:"keyboard"})

  return {
    start:renderer.start,
    color:renderer.color,
    beacon(index) {
      if (!moving || name!=="socials") return
      pointer.bx = .62*Math.cos(index*2.4)
      pointer.by = .58*Math.sin(index*2.4)
      gsap.fromTo(pointer,{beacon:1},{beacon:0,duration:.75,overwrite:"auto"})
    },
    invalid() {
      if (moving && name==="locked") gsap.fromTo(pointer,{crack:1},{crack:0,duration:.56,overwrite:"auto"})
    },
    area(width,height) {
      Object.assign(area,tabletArea(width,height))
      gsap.killTweensOf(pointer.area)
      if (moving && name==="radial") gsap.to(pointer.area,{...area,duration:.21,ease:"power2.out"})
      else Object.assign(pointer.area,area)
      if (name==="radial") {
        target = null
        renderer.refresh()
      }
    },
    unlock() {
      if (!moving || name!=="locked") return
      finish()
      gsap.to(pointer,{open:1,duration:.2,ease:"power2.out",overwrite:"auto"})
    },
    signal(groups,duration=.16) {
      if (groups!==undefined && groups!==goal) {
        goal = groups
        gsap.killTweensOf(pointer,"groups")
        if (moving && name==="locked") {
          target = null
          gsap.to(pointer,{groups,duration,ease:duration>.3 ? "none" : "power2.out",
            onUpdate:()=>{ if (transition.progress<1) target=null }})
        } else pointer.groups = groups
      }
      if (moving && !reduced.matches) {
        const pulse = groups===undefined || Number.isInteger(groups) ? 1 : .42
        gsap.fromTo(pointer,{pulse},{pulse:0,duration:.46,ease:"power1.out",overwrite:"auto"})
      }
      renderer.refresh()
    },
    configure(density,on,cursor) {
      moving = on
      lastClick = lastTap = shakeStart = -Infinity
      energy = 0
      delete stage.dataset.hit
      interactive = cursor
      ripples.length = 0
      clearScore()
      controls.hover = null
      release()
      finish()
      gsap.killTweensOf(pointer)
      pointer.groups = goal
      gsap.killTweensOf(pointer.area)
      Object.assign(pointer.area,area)
      resetEffects()
      pointer.x = pointer.y = pointer.pulse = pointer.open = 0
      renderer.configure(density,on)
    },
    show(next) {
      if (name === next) return
      taps = 0
      lastClick = lastTap = shakeStart = -Infinity
      energy = 0
      delete stage.dataset.hit
      ripples.length = 0
      clearScore()
      beatTime = 0
      controls.hover = null
      release()
      name = next
      gsap.killTweensOf(pointer,"open,kick,beacon,crack,pulse")
      pointer.pulse = 0
      pointer.open = 0
      stage.dataset.shape = name
      resetEffects()
      caption[0].textContent = "Fig. 0" + (Object.keys(labels).indexOf(name)+1)
      caption[1].textContent = labels[name]
      finish()
      if (moving && points.length) {
        source = points
        transition.progress = 0
        gsap.to(transition,{progress:1,duration:timing.morph,ease:"none"})
      }
      renderer.refresh()
    }
  }
}

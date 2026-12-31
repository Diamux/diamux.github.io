// One smooth figure eight, then a short pattern of jumps between its landmarks.
const jumpMap = [0,3,7,2,6,1,5,2,0]
function penPose(t,pointer) {
  const tau = 2*Math.PI
  const loop = tau/1.45
  const jumpTime = timing.jump
  const clock = t%(loop+(jumpMap.length-1)*jumpTime)
  const offset = pointer.x*1.6
  const point = phase => ({
    x:-.12+.38*Math.sin(phase), y:.27+.135*Math.sin(2*phase)+pointer.y*.1
  })
  let phase = clock*1.45+offset
  let tip = point(phase), target = null, beat = 0
  if (clock>=loop) {
    const step = (clock-loop)/jumpTime
    const index = Math.min(jumpMap.length-2,Math.floor(step))
    beat = step-index
    const from = jumpMap[index]*tau/8+offset
    const to = jumpMap[index+1]*tau/8+offset
    const origin = point(from)
    target = point(to)
    // Settle on the old target, then accelerate and brake on a straight jump.
    const u = Math.max(0,Math.min(1,(beat-.43)/.54))
    const p = u*u*(3-2*u)
    tip = {x:origin.x+(target.x-origin.x)*p,y:origin.y+(target.y-origin.y)*p}
    phase = from+(to-from)*p
  }
  if (pointer.trace>0) {
    tip.x += (pointer.tipX-tip.x)*pointer.trace
    tip.y += (pointer.tipY-tip.y)*pointer.trace
    target = null
  }
  const angle = .62+.065*Math.cos(phase)
  return {tip,phase,beat,target,c:Math.cos(angle),s:Math.sin(angle)}
}

// Top view, with the CTL-472's 210:146 body and dotted 152:95 drawing area.
function tablet(x,y,t,pointer={x:0,y:0}) {
  const {tip,phase,beat,target,c,s} = pointer.pose || penPose(t,pointer)
  const dx = x-tip.x, dy = y-tip.y
  const length = dx*s-dy*c, side = dx*c+dy*s
  const radius = Math.min(.101,.012+length*.34)
  if (length>0 && length<1.38 && Math.abs(side)<radius+.052) {
    if (Math.abs(side)>radius || Math.hypot(side,Math.max(0,length-1.29))>.09) return 0
    if (length<.19 || Math.abs(length-.27)<.024 || Math.abs(length-1.22)<.024) return 1
    if (length>.42 && length<.68 && Math.abs(side+.025)<.03) return .06
    return .46+.54*Math.max(0,1-Math.abs(side+.03)*10)
  }
  const distance = Math.hypot(dx,dy)
  if (Math.abs(distance-.105)<.026) return .98
  if (pointer.pulse>0 && Math.abs(distance-.11-(1-pointer.pulse)*.62)<.03) return pointer.pulse
  const u = x+.04, v = y-.22
  const a = Math.abs(u), b = Math.abs(v)
  const edge = Math.hypot(Math.max(0,a-.96),Math.max(0,b-.64))
  if (edge>.09) return 0
  if (edge>.044) return .92
  if (Math.hypot(u+.85,v+.56)<.034) return 1
  if (a>.78 || b>.495) return .065
  if (target) {
    const next = Math.hypot(x-target.x,y-target.y)
    if (Math.abs(next-.10)<.023 || Math.abs(next-.10-.16*(1-beat))<.016) return .96
    if (next<.08) return .36
    if (beat<.42 && Math.abs(distance-.12-beat*.33)<.023) return 1-beat
  }
  const inkX = (x+.12)/.38
  const inkY = (y-.27-pointer.y*.1)/.27
  if (Math.abs(inkX)<=1.01 && Math.abs(Math.abs(inkY)-Math.abs(inkX)*Math.sqrt(Math.max(0,1-inkX*inkX)))<.08) {
    // Recover the branch of the figure eight to fade ink behind the moving nib.
    const theta = Math.atan2(inkX,inkY/(inkX || .001))
    const age = (phase-theta+4*Math.PI)%(2*Math.PI)
    return target ? .3 : .38+.62*Math.exp(-age*.64)
  }
  if (a>.65 && b>.365 && (Math.abs(a-.76)<.022 || Math.abs(b-.475)<.022)) return 1
  const dot = Math.hypot(a-Math.round(a/.095)*.095,b-Math.round(b/.095)*.095)
  return dot<.021 ? .58 : .03
}

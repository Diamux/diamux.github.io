// The common 100 mm setting spans 80% of the body. Leave room for larger
// areas without shrinking the default preview to a third of the surface.
function tabletArea(width,height) {
  return {w:.99*width/(width+18),h:.615*height/(height+12)}
}

function penPose(t,pointer) {
  const {w,h} = pointer.area || tabletArea(100,56.25)
  const step = t/timing.jump
  const index = Math.floor(step)%penMap.length
  const beat = step%1
  const [x,y,cx,cy] = penMap[index]
  const [tx,ty] = penMap[(index+1)%penMap.length]
  const slider = cx!==undefined
  function point(p) {
    const q = 1-p
    const u = slider ? q*q*x+2*q*p*cx+p*p*tx : q*x+p*tx
    const v = slider ? q*q*y+2*q*p*cy+p*p*ty : q*y+p*ty
    return {x:-.04+w*u,y:.22+h*v}
  }
  const u = Math.min(1,Math.max(0,(beat-(slider ? .08 : .48))/(slider ? .88 : .48)))
  const p = u*u*(3-2*u)
  const tip = point(p)
  const brush = pointer.brush
  if (brush?.power) {
    tip.x += (Math.max(-w,Math.min(w,brush.x+.04))-.04-tip.x)*brush.power
    tip.y += (Math.max(-h,Math.min(h,brush.y-.22))+.22-tip.y)*brush.power
  }
  const angle = .58-.22*tip.x+.04*Math.cos(t*3)+pointer.x*.06
  // Keep the cap in view even at the upper edge of a large area.
  const penLength = Math.min(1.32,(1.08+tip.y)/Math.cos(angle),(1.24-tip.x)/Math.sin(angle))
  const path = slider ? Array.from({length:29},(_,i)=>point(i/28)) : []
  const trail = brush?.power>.1 ? [] : Array.from({length:11},(_,i)=>point(Math.max(0,p-i*.036)))
  return {tip,beat,target:point(1),path,trail,w,h,penLength,c:Math.cos(angle),s:Math.sin(angle)}
}

// A sparse bezel separates the active rectangle from the physical outline.
function tablet(x,y,t,pointer={x:0,y:0}) {
  const {tip,beat,target,path,trail,w,h,penLength,c,s} = pointer.pose || penPose(t,pointer)
  const dx = x-tip.x, dy = y-tip.y
  const length = dx*s-dy*c, side = dx*c+dy*s
  const radius = Math.min(.079,.012+length*.3)
  if (length>0 && length<penLength && Math.abs(side)<radius+.026) {
    if (Math.abs(side)>radius || Math.hypot(side,Math.max(0,length-penLength+.079))>.079) return 0
    if (length<.19 || Math.abs(length-.27)<.024 || Math.abs(length-penLength+.16)<.024) return 1
    if (length>.42 && length<.68 && Math.abs(side+.025)<.03) return .06
    return .46+.54*Math.max(0,1-Math.abs(side+.03)*10)
  }
  const distance = Math.hypot(dx,dy)
  const ring = Math.max(.047,Math.min(.112,h*.26,w*.24))
  if (Math.abs(distance-ring)<.022) return .98
  if (pointer.pulse>0 && Math.abs(distance-.11-(1-pointer.pulse)*.62)<.03) return pointer.pulse
  const u = x+.04, v = y-.22
  const a = Math.abs(u), b = Math.abs(v)
  const edge = Math.hypot(Math.max(0,a-.96),Math.max(0,b-.64))
  if (edge>.09) return 0
  if (edge>.054) return .69
  if (Math.hypot(u+.91,v+.645)<.032) return 1
  const border = Math.max(a-w,b-h)
  const corner = a>w-.11 && b>h-.11
  if (Math.abs(border)<(corner ? .027 : .017)) return corner ? 1 : .53
  if (border>0) return 0
  const next = Math.hypot(x-target.x,y-target.y)
  const approach = Math.max(0,Math.min(.15,.27*w-ring,.29*h-ring))
  if (Math.abs(next-ring)<.023 || Math.abs(next-ring-approach*(1-beat))<.017) return 1
  if (next<ring) return next<.035 ? 1 : .29
  if (beat<.32 && Math.abs(distance-ring-beat*.36)<.019) return 1-beat
  for (let i=0;i<trail.length;i++) {
    if ((x-trail[i].x)**2+(y-trail[i].y)**2<.0021) return 1-i*.067
  }
  let ink = Infinity
  for (const pt of path) ink = Math.min(ink,(x-pt.x)**2+(y-pt.y)**2)
  if (ink<.0064) return ink>.002 ? .86 : .29
  const dot = Math.hypot(a-Math.round(a/.095)*.095,b-Math.round(b/.095)*.095)
  return dot<.021 ? .4 : .02
}

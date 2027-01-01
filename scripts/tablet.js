// A schematic scale keeps very small areas readable on a coarse character grid.
function tabletArea(width,height) {
  return {w:.73*Math.sqrt(width/350),h:.45*Math.sqrt(height/197)}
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
  const angle = .58-.22*tip.x+.04*Math.cos(t*3)+pointer.x*.06
  // Keep the cap in view even at the upper edge of a large area.
  const penLength = Math.min(1.38,(1.08+tip.y)/Math.cos(angle))
  const path = slider ? Array.from({length:17},(_,i)=>point(i/16)) : []
  const trail = Array.from({length:8},(_,i)=>point(Math.max(0,p-i*.05)))
  return {tip,beat,target:point(1),path,trail,w,h,penLength,c:Math.cos(angle),s:Math.sin(angle)}
}

// Top view, with the CTL-472's 210:146 body and dotted 152:95 drawing area.
function tablet(x,y,t,pointer={x:0,y:0}) {
  const {tip,beat,target,path,trail,w,h,penLength,c,s} = pointer.pose || penPose(t,pointer)
  const dx = x-tip.x, dy = y-tip.y
  const length = dx*s-dy*c, side = dx*c+dy*s
  const radius = Math.min(.101,.012+length*.34)
  if (length>0 && length<penLength && Math.abs(side)<radius+.052) {
    if (Math.abs(side)>radius || Math.hypot(side,Math.max(0,length-penLength+.09))>.09) return 0
    if (length<.19 || Math.abs(length-.27)<.024 || Math.abs(length-penLength+.16)<.024) return 1
    if (length>.42 && length<.68 && Math.abs(side+.025)<.03) return .06
    return .46+.54*Math.max(0,1-Math.abs(side+.03)*10)
  }
  const distance = Math.hypot(dx,dy)
  const ring = Math.max(.045,Math.min(.095,h*.33,w*.29))
  if (Math.abs(distance-ring)<.022) return .98
  if (pointer.pulse>0 && Math.abs(distance-.11-(1-pointer.pulse)*.62)<.03) return pointer.pulse
  const u = x+.04, v = y-.22
  const a = Math.abs(u), b = Math.abs(v)
  const edge = Math.hypot(Math.max(0,a-.96),Math.max(0,b-.64))
  if (edge>.09) return 0
  if (edge>.044) return .92
  if (Math.hypot(u+.85,v+.56)<.034) return 1
  if (a>.78 || b>.495) return .065
  if (a>.65 && b>.365 && (Math.abs(a-.76)<.022 || Math.abs(b-.475)<.022)) return 1
  if (a<=w+.02 && b<=h+.02 && (a>w-.014 || b>h-.014)) return .82
  if (a>w+.18 || b>h+.18) return .065
  const next = Math.hypot(x-target.x,y-target.y)
  if (Math.abs(next-ring)<.022 || Math.abs(next-ring-.14*(1-beat))<.015) return .96
  if (next<ring) return .36
  if (beat<.32 && Math.abs(distance-ring-beat*.36)<.019) return 1-beat
  for (let i=0;i<trail.length;i++) {
    if ((x-trail[i].x)**2+(y-trail[i].y)**2<.0017) return 1-i*.1
  }
  let ink = Infinity
  for (const pt of path) ink = Math.min(ink,(x-pt.x)**2+(y-pt.y)**2)
  if (ink<.0036) return ink>.001 ? .68 : .24
  const dot = Math.hypot(a-Math.round(a/.095)*.095,b-Math.round(b/.095)*.095)
  return dot<.021 ? .58 : .03
}

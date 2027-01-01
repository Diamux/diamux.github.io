// The same cells fall into their final positions on both renderers.
function assembleDiamond(points,rows,progress) {
  for (const point of points) {
    const phase = .5+.5*Math.sin(71*point.x)
    const t = Math.min(1,Math.max(0,(progress-.23*phase)/.77))
    if (t===1) continue
    const fall = (1-t)**2
    point.y -= rows*fall*(.24+.64*phase)
    if (t<.62) {
      point.light *= .36+.64*t
      point.glyph = ".:+*#01@"[Math.abs(Math.floor(point.y+t*25))%8]
    }
  }
}

// Store the nearest surface under each cut, undoing the camera tilt.
// Project it again each frame so a crack travels around the facets.
const tiltCos = Math.cos(.32), tiltSin = Math.sin(.32)
function gemCell(gem,x,y) {
  const col = Math.round(x*gem.scale)+Math.floor(gem.cols/2)
  const row = Math.round(y*gem.scale)+Math.floor(gem.rows/2)
  return col<0 || col>=gem.cols ? -1 : row*gem.cols+col
}
function surfaceMark(gem,x,y,growth) {
  const depth = gem.depths[gemCell(gem,x,y)]
  if (!Number.isFinite(depth)) return
  const vertical = (y*gem.scale+Math.floor(gem.rows/2)-gem.scale)/gem.size
  return {x:(x*gem.scale+Math.floor(gem.cols/2)-gem.cols/2)/gem.size,
    y:vertical*tiltCos-depth*tiltSin,z:depth*tiltCos+vertical*tiltSin,growth}
}
function projectMark(gem,mark,cos,sin) {
  const z = mark.x*sin+mark.z*cos
  return {
    x:((mark.x*cos-mark.z*sin)*gem.size+gem.cols/2-Math.floor(gem.cols/2))/gem.scale,
    y:((mark.y*tiltCos+z*tiltSin)*gem.size+gem.scale-Math.floor(gem.rows/2))/gem.scale,
    depth:z*tiltCos-mark.y*tiltSin
  }
}

function cutDiamond(gem,point,id,now,previous,drag=false) {
  const origin = surfaceMark(gem,point.x,point.y,0)
  if (!origin) return
  const marks = [origin]
  function branch(x,y,angle,length,start,end,fork) {
    const count = Math.ceil(length*gem.scale*1.6)
    for (let i=1;i<=count;i++) {
      if (i%3===1) angle += (Math.random()-.5)*(fork ? 1.15 : .42)
      x += Math.cos(angle)*length/count
      y += Math.sin(angle)*length/count
      const growth = start+(end-start)*i/count
      const mark = surfaceMark(gem,x,y,growth)
      if (!mark) break
      marks.push(mark)
      if (fork && i===Math.floor(count*.42)) {
        branch(x,y,angle+(Math.random()<.5 ? -.83 : .83),length*.42,growth,end,false)
      }
    }
  }
  if (previous) {
    const delta = gem.angle-previous.angle
    const anchor = projectMark(gem,previous.origin,Math.cos(delta),Math.sin(delta))
    const dx = anchor.x-point.x, dy = anchor.y-point.y
    const distance = Math.hypot(dx,dy)
    if (drag || distance<.85) {
      // Keep both ends pinned even during a fast sweep across the stone.
      const steps = Math.ceil(distance*gem.scale*2)
      const phase = Math.random()*6.28
      for (let i=1;i<=steps;i++) {
        const t = i/steps
        const bend = Math.sin(t*Math.PI)*Math.sin(t*distance*32+phase)*.047
        const mark = surfaceMark(gem,point.x+t*dx-bend*dy,point.y+t*dy+bend*dx,t*.06)
        if (mark) marks.push(mark)
      }
    }
  }
  const seed = Math.random()*6.28
  const count = drag ? 2 : 5+Math.floor(Math.random()*3)
  for (let i=0;i<count;i++) {
    branch(point.x,point.y,seed+i*6.28/count,(drag ? .17 : .54)*(.74+Math.random()*.54),0,.76+Math.random()*.24,!drag)
  }
  return {id,origin,marks,angle:gem.angle,start:now,seed,heal:370+Math.random()*180,point}
}

function shadeDiamond(points,gem,hits,trail,now) {
  const seams = new Set()
  const chips = []
  for (let i=hits.length-1;i>=0;i--) {
    const hit = hits[i]
    const age = now-hit.start
    const held = (hit.end ?? now)-hit.start
    const recovery = Math.max(0,age-Math.max(held,165))/hit.heal
    if (recovery>=1) { hits.splice(i,1); continue }
    const reach = (.62*Math.min(1,age/105)+.38*Math.min(1,held/760))*(1-recovery**2)
    const delta = gem.angle-hit.angle
    const cos = Math.cos(delta), sin = Math.sin(delta)
    for (const mark of hit.marks) {
      if (mark.growth>reach) continue
      const p = projectMark(gem,mark,cos,sin)
      const index = gemCell(gem,p.x,p.y)
      if (Math.abs(gem.depths[index]-p.depth)<3/gem.size) seams.add(index)
    }
    const t = age/335
    if (t>=1) continue
    const center = projectMark(gem,hit.origin,cos,sin)
    for (let j=0;j<5;j++) {
      const a = hit.seed+j*2.4
      chips.push({x:(center.x+t*.36*Math.cos(a))*gem.scale,
        y:(center.y+t*.36*Math.sin(a)+t*t*.22)*gem.scale,light:1-t,glyph:"*+:.%"[j]})
    }
  }
  while (trail.length && now-trail[0].start>245) trail.shift()
  for (const p of points) {
    const index = gemCell(gem,p.x/gem.scale,p.y/gem.scale)
    if (seams.has(index)) {
      p.light = 0
      p.glyph = " "
    } else if (seams.has(index-1) || seams.has(index-gem.cols)) {
      p.light = .94+.06*Math.sin(now*.04+p.y)
      p.glyph = Math.sin(now*.023+p.y)>.48 ? "+" : seams.has(index-1) ? "/" : "="
      if (hits.some(hit=>hit.end===undefined && now-hit.start>180)) p.x += .54*Math.sin(now*.046+p.y)
    } else {
      for (let i=trail.length-1;i>=0;i--) {
        const cursor = trail[i]
        const d = (p.x/gem.scale-cursor.x)**2+(p.y/gem.scale-cursor.y)**2
        if (d>.04) continue
        p.light += (1-d/.04)*(1-(now-cursor.start)/245)*.64
        if (d<.005) p.glyph = "+"
        break
      }
    }
  }
  points.push(...chips)
}

// Project a brilliant cut onto a grid. Each triangle has its own moving reflection.
function drawDiamond(width, height, cell, angle, pixels) {
  const count = 8
  const turn = 2 * Math.PI / count

  function ring(radius, y, offset = 0) {
    return Array.from({length:count}, (_, index) => {
      const a = angle + index * turn + offset
      return [radius * Math.cos(a), y, radius * Math.sin(a)]
    })
  }

    const size = width * .46
    const tilt = .32
    function project([x,y,z]) {
      const vertical = y * Math.cos(tilt) + z * Math.sin(tilt)
      return [width/2 + x*size, height*.43 + vertical*size, z*Math.cos(tilt)-y*Math.sin(tilt)]
    }
    const crown = ring(.62,-.48).map(project)
    const rim = ring(1,-.12,turn/2).map(project)
    const bottom = ring(.78,.15).map(project)
    const tip = project([0,.98,0])
    const center = project([0,-.48,0])
    const faces = []
    for (let i=0; i<count; i++) {
      const j = (i+1)%count
      faces.push([center,crown[i],crown[j]], [crown[i],rim[i],crown[j]],
        [rim[i],rim[j],crown[j]], [rim[i],bottom[i],bottom[j]],
        [rim[i],bottom[j],rim[j]], [bottom[i],tip,bottom[j]])
    }
    // Keep only the nearest surface at each character.
    const columns = Math.ceil(width/cell)
    const depths = new Float32Array(columns*Math.ceil(height/cell)).fill(-Infinity)
    for (const [a,b,c] of faces) {
      const dx = b[0]-a[0], dy = b[1]-a[1]
      const ex = c[0]-a[0], ey = c[1]-a[1]
      const area = dx*ey-dy*ex
      if (Math.abs(area)<1) continue
      const light = .5+.5*Math.sin(4*angle + 9*(a[2]+b[2]) + c[0]/size)
      const left = Math.floor(Math.min(a[0],b[0],c[0])/cell)
      const right = Math.ceil(Math.max(a[0],b[0],c[0])/cell)
      const top = Math.floor(Math.min(a[1],b[1],c[1])/cell)
      const base = Math.ceil(Math.max(a[1],b[1],c[1])/cell)
      for (let row=top; row<=base; row++) {
        for (let col=left; col<=right; col++) {
          const x = col*cell, y = row*cell
          const u = ((x-a[0])*ey-(y-a[1])*ex)/area
          const v = ((y-a[1])*dx-(x-a[0])*dy)/area
          const edge = Math.min(u,v,1-u-v)
          if (edge < 0) continue
          const index = row*columns+col
          const depth = a[2]*(1-u-v) + b[2]*u + c[2]*v
          if (depth <= depths[index]) continue
          depths[index] = depth
          const shade = Math.min(1, .06 + light*.63 + v*.23 + (edge<.035 ? .38 : 0))
          pixels[index] = shade
        }
      }
    }
    return depths
}

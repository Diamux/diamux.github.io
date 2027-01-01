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

// Keep nearby characters together so the gem splits along facets.
function scatterDiamond(points,rows,elapsed) {
  const power = Math.sin(Math.PI*Math.sqrt(elapsed))**2
  for (const point of points) {
    const angle = Math.round(Math.atan2(point.y,point.x)*2.55)/2.55
    const distance = rows*power*(.09+.1*Math.abs(Math.sin(angle*7)))
    point.x += Math.cos(angle)*distance
    point.y += Math.sin(angle)*distance
    if (power>.5 && Math.round(point.x+point.y)%4===0) point.glyph = "+"
  }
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
}

const beatPeriod = 2.4
// A short quiet gap releases the lock. The score clock belongs to the last valid hit.
function judgeTap(previous,now,beat) {
  if (now-previous<timing.notelock*1000) return null
  return {score:String(hitScore(beat) || "MISS"),start:now,duration:.84}
}

function shakeOffset(elapsed,rows) {
  const progress = elapsed/(timing.shake*1000)
  if (progress>=1 || progress<0) return 0
  return Math.cos(progress*6*Math.PI)*rows*.049*(1-progress)**2
}
function hitScore(seconds) {
  const errorMs = Math.round(1000 * Math.abs(seconds % beatPeriod - beatPeriod/2))
  if (errorMs <= 220) return 300
  if (errorMs <= 370) return 100
  if (errorMs <= 540) return 50
  return 0
}

// Draw the score in the same character grid as the ring, even on Canvas 2D.
const scoreGlyphs = {
  0:[".###.","##.##","##.##","##.##","##.##","##.##",".###."],
  1:["..##.",".###.","..##.","..##.","..##.","..##.","#####"],
  3:["####.","...##","...##",".###.","...##","...##","####."],
  5:["#####","##...","##...","####.","...##","...##","####."],
  M:["#...#","##.##","#####","#.#.#","#...#","#...#","#...#"],
  I:["###",".#.",".#.",".#.",".#.",".#.","###"],
  S:[".###","#...","#...",".##.","...#","...#","###."]
}
function drawScore(points,score,rows) {
  const letters = Array.from(score, char => scoreGlyphs[char])
  const width = letters.reduce((sum,glyph) => sum + glyph[0].length + 1,-1)
  const scale = Math.max(1,Math.floor(rows*.42/width))
  for (let y=0; y<7*scale; y++) {
    const line = letters.map(glyph => glyph[Math.floor(y/scale)]).join(".")
    for (let x=0; x<width*scale; x++) {
      if (line[Math.floor(x/scale)] === "#") {
        points.push({x:x-Math.floor(width*scale/2),y:y-Math.floor(3.5*scale),light:.92})
      }
    }
  }
}

// Scatter the original digits into the new score, then release them before the next beat.
function scoreEffect(points,score,rows,age,duration) {
  const radius = rows*.43
  const power = {"300":1,"100":.74,"50":.52,"MISS":.24}[score]
  const leave = Math.max(0,Math.min(1,(age-duration+.2)/.2))
  const digits = []
  drawScore(digits,score,rows)
  digits.forEach(({x,y},i) => {
    const delay = .04*(1+Math.sin(i*17))
    const p = Math.max(0,Math.min(1,(age-delay)/.15))
    const scatter = (1-p)**3+leave**2
    const angle = i*2.4
    const scale = 1+.13*Math.sin(p*Math.PI)
    const offset = radius*.47*scatter
    const glint = Math.abs(x/radius-(age-.43)*4)<.07
    if (leave>.5 && i%4 < (leave-.5)*8) return
    points.push({
      x:x*scale+Math.cos(angle)*offset,
      y:y*scale+Math.sin(angle)*offset,
      light:(.6+.32*p)*(1-leave),
      glyph:scatter>.04 ? "+*#%:x"[i%6] : glint ? "@" : undefined
    })
  })

  // Expanding broken rings and short radial trails. Better hits emit more sparks.
  if (age>.72) return
  const count = Math.round(14+power*26)
  for (let i=0; i<count; i++) {
    const angle = i*2*Math.PI/count
    const p = age/(.48+.22*Math.sin(13*i))
    if (p>=1) continue
    const distance = .59+(.26+.22*power)*(1-(1-p)**3)
    const length = Math.ceil(1+power*5*(1-p))
    for (let j=0; j<length; j++) {
      const r = radius*distance-j
      points.push({x:r*Math.cos(angle),y:r*Math.sin(angle),
        light:(1-p)*(1-j/length),glyph:j ? "." : p<.35 ? "*" : "+"})
    }
  }
  for (let wave=0; wave<(score==="300" ? 2 : 1); wave++) {
    const p = (age-wave*.105)/.43
    if (p<0 || p>=1) continue
    const r = radius*(.58+.46*(1-(1-p)**2))
    for (let i=0; i<160; i++) {
      if (i%10 < 10*p) continue
      const a = i*Math.PI/80+p*.22
      points.push({x:r*Math.cos(a),y:r*Math.sin(a),light:1-p,glyph:p<.35 ? "+" : "."})
    }
  }
}

function hitCircle(x,y,t,scored = false) {
  const r = Math.hypot(x,y)
  // The target and the approach ring coincide halfway through the beat.
  const phase = Math.cos(t*Math.PI/beatPeriod)
  const ring = .6 + .39*(Math.sqrt(phase*phase+.0064)-.08)
  const distance = Math.abs(r-ring)
  if (Math.abs(r-.6)<.044) return 1
  if (distance < .049) {
    const glow = hitScore(t)===300 ? 1 : .72
    return glow*(1+Math.cos(Math.PI*distance/.049))/2
  }
  if (scored) return 0
  if (r>.53) return 0
  if (Math.abs(x)<.04 && Math.abs(y)<.27) return 1
  if (Math.abs(x+y+.23)<.048 && x<0 && x>-.17) return 1
  return .13+.33*(.53-r)
}

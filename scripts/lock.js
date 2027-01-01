function padlock(x,y,t,pointer={}) {
  const a = Math.abs(x)
  if (y<-.18) {
    const lift = pointer.open || 0
    if (x>0 && y>-.18-.27*lift) return 0
    const arc = Math.hypot(x+.1*lift,Math.min(0,y+.44+.14*lift))
    return arc>.32 && arc<.5 ? .52+.45*Math.cos(18*(arc-.397)) : 0
  }
  if (a>.74 || y>.87 || Math.hypot(Math.max(0,a-.65),Math.max(0,Math.abs(y-.345)-.435))>.09) return 0
  if (pointer.crack>0) {
    const seam = x-.25+.24*y+.085*Math.sin(26*y)
    if (Math.abs(seam)<.08*pointer.crack) return 0
    if (Math.abs(seam)<.11*pointer.crack) return 1
  }
  const hole = Math.min(Math.hypot(x,y-.19)-.145,Math.max(a-.075-.11*(y-.19),.19-y,y-.52))
  if (hole<.04) return hole<0 ? 0 : .97
  if (y>.63 && y<.73 && a<.54) {
    const slot = (x+.55)/.22
    return slot%1<.8 ? (slot<(pointer.groups || 0) ? 1 : .05) : .24
  }
  if (a>.68 || y<-.12 || y>.81) return .98
  if (pointer.pulse>0 && Math.abs(y+.17-(1-pointer.pulse)*1.12)<.04) return .98
  const sweep = .33+.5*Math.sin(t*1.8)
  return .28+.15*Math.sin(x*27)+.39*Math.exp(-90*(y-sweep)**2)+.25*(pointer.pulse || 0)
}

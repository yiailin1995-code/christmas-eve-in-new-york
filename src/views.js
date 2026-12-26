import { L } from './lang.js';
import { clamp } from './util.js';

// A viewpoint changes the local lens only. Other visitors keep seeing the
// explorer at their last walking position until they join a photo.
const stops = [
  { name:L('洛克菲勒大厦', '30 Rockefeller Plaza'), caption:L('洛克菲勒广场 30 号', 'The Art Deco tower'), photo:'tree',
    c:[0,8,90], t:[0,70,-38], fov:[81,84], detailLabel:L('看塔楼近景', 'See the top'),
    detail:{name:L('大厦上层退台', 'The upper setbacks'),caption:L('洛克菲勒广场 30 号', 'The Art Deco tower'),photo:'tree',detailLabel:L('看大厦全景', 'See the whole tower'),
      c:[-67,228,-5], t:[0,236,-72],fov:[42,76],minWidth:55,narrow:[-67,212,-8]} },
  { name:L('大厦正门', 'The main entrance'), caption:L('声音 · 智慧 · 光', 'Sound · Wisdom · Light'), photo:'portal',
    c:[1.52,1.68,-10.05], t:[0,5.98,-27.64], fov:[47,88], narrow:[0,1.83,-8.18] },
  { name:L('下沉式滑冰场', 'The Rink'), caption:'1936 — 2026', photo:'rink',
    c:[11,7.5,37.6], t:[0,-2.6,18], fov:[54,80], narrow:[6,6.5,39.5] },
  { name:L('普罗米修斯', 'Prometheus'), caption:L('保罗·曼希普的雕塑', 'Sculpture by Paul Manship'), photo:'gold',
    c:[.68,-1.92,23.22], t:[.56,-2.24,11.25], fov:[36,68], narrow:[.82,-1.8,24.1] },
  { name:L('冰面上的夜景', 'Night on the ice'), caption:L('滑冰场 · 冰上视角', 'The Rink · at ice level'), photo:'gold', iceLevel:true,
    c:[9.5,-3.4,31.6], t:[0,-1.5,13], fov:[52,84], narrow:[4.5,-3.05,31.9] },
  { name:L('海峡花园橱窗', 'Channel Gardens'), caption:L('洛克菲勒中心', 'Holiday windows'), photo:'toy',
    c:[-5.15,1.68,68.85], t:[-11.1,2.2,68.2], fov:[48,84], narrow:[-4.65,2,68.2] },
  { name:L('第五大道节日橱窗', 'Fifth Avenue'), caption:L('萨克斯第五大道百货', 'Holiday windows at Saks'), photo:'fifth',
    showLabel:L('看灯光秀', 'See the light show'),
    show:{name:L('萨克斯灯光秀', 'Saks light show'),caption:L('第五大道 · 节日灯饰', 'Fifth Avenue · holiday lights'),photo:'fifth',showLabel:L('看节日橱窗', 'See the windows'),detailLabel:L('看黄色出租车', 'See the yellow cab'),
      c:[0,8.35,96.6], t:[0,18.4,132], fov:[74,99],minWidth:99,narrow:[0,11.2,86]},
    c:[0,2.35,111.5], t:[0,4.05,132], fov:[43,76], narrow:[0,2.3,111.5],detailLabel:L('看黄色出租车', 'See the yellow cab'),
    detail:{name:L('黄色出租车', 'Yellow cab'),caption:L('第五大道 · 路边近景', 'Fifth Avenue · at the curb'),photo:'taxi',showLabel:L('看灯光秀', 'See the light show'),detailLabel:L('看第五大道橱窗', 'See the windows'),
      c:[-4.9,1.34,104.4],t:[-.1,.94,109.8],fov:[34,75],minWidth:45,narrow:[-6.35,1.4,103.25]} },
];

export class Views {
  constructor() { this.index = 0; this.select(0); }
  select(delta, lens) {
    this.index = (this.index + delta + stops.length) % stops.length;
    const stop = stops[this.index];
    this.current = (lens && stop[lens]) || stop;
    this.yaw = this.pitch = 0; this.scale = 1;
    return this.current;
  }
  toggle(lens) { return this.select(0,this.current === stops[this.index][lens] ? null : lens); }
  zoom(factor) { this.scale = clamp(this.scale * factor, .32, 1.2); }
  drag(dx,dy) {
    const step = this.scale * 2 / Math.max(420,innerHeight);
    this.yaw = clamp(this.yaw - dx*step,-.9,.9);
    this.pitch = clamp(this.pitch + dy*step,-.65,.65);
  }
  pose(out) {
    const s=this.current, portrait=innerHeight>innerWidth;
    out.p.set(...(portrait && s.narrow || s.c));
    out.t.set(...s.t).sub(out.p);
    const yaw=Math.atan2(out.t.x,out.t.z)+this.yaw;
    const pitch=clamp(Math.atan2(out.t.y, Math.hypot(out.t.x,out.t.z))+this.pitch,-1.48,1.48);
    out.t.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).add(out.p);
    // Near-square windows still need space for the whole cab and roofline.
    const fit = !portrait && s.minWidth
      ? 360/Math.PI*Math.atan(Math.tan(s.minWidth*Math.PI/360)*innerHeight/innerWidth) : 0;
    out.fov = Math.max(s.fov[portrait ? 1 : 0],fit)*this.scale;
    out.sx = 0; out.sy = 0;
  }
}

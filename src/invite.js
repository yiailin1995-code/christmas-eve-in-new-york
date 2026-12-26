import { L } from './lang.js';
import { qr } from './qr.js';
import { SERIF, SANS } from './photo.js';

/* The picture you send to friends: your portrait, and a code that brings them to your side */
export function invitation(shot, { name, url, location = L('圣诞树下', 'under the tree') }) {
  const W = 1080, m = 40, p = W - m * 2, foot = 310, c = document.createElement('canvas'); c.width = W; c.height = m + p + foot; const x = c.getContext('2d');
  x.fillStyle = '#f6efe1'; x.fillRect(0, 0, W, c.height); x.drawImage(shot, m, m, p, p);
  const code = qr(url), n = code.length, size = 236, left = W - m - size, top = m + p + (foot - size) / 2; x.fillStyle = '#2a1512';
  const at = i => Math.round((i * size) / n); code.forEach((r, i) => r.forEach((d, j) => { if (d) x.fillRect(left + at(j), Math.round(top) + at(i), at(j + 1) - at(j), at(i + 1) - at(i)); }));
  const line = (t, y, px, font, color, weight = '') => { x.fillStyle = color; do x.font = `${weight} ${px}px ${font}`; while (x.measureText(t).width > left - m - 48 && (px -= 1) > 18); x.fillText(t, m + 8, y); };
  const y = m + p; line(L('纽约圣诞夜', 'Christmas Eve in New York'), y + 112, 78, SERIF, '#3a1d1a', '700'); line(L(`${name ? name + " " : "我"}在${location}等你`, `${name ? name + " is" : "I'm"} waiting ${location}`), y + 180, 40, SERIF, '#3a1d1a'); line(L('扫码来我身边，一起拍张照', 'Scan to join me for a photo'), y + 240, 29, SANS, '#7d6a58');
  return c;
}

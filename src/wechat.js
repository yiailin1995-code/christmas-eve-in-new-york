import { L } from './lang.js';
/* WeChat's own browser has no share menu for pages and ignores download links. What works there:
   its "⋯" menu, which sends the page's current address and title, and holding down on a picture. */
export const inWeChat = /MicroMessenger/i.test(navigator.userAgent) || new URLSearchParams(location.search).has('wechat');
const KEY = 'tree-mine', mine = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { return []; } };
// the address bar becomes the invitation, so whatever way someone shares the page, friends arrive beside them
export function carryInvite(link, name) {
  const id = new URL(link).searchParams.get('with'); if (id) try { sessionStorage.setItem(KEY, JSON.stringify([...mine().filter(v => v !== id), id].slice(-20))); } catch { /* private mode */ }
  if (link !== location.href) history.replaceState(null, '', link);
  document.title = name ? L(`${name} 在纽约的圣诞树下等你，来一起拍照`, `${name} is waiting under the tree in New York. Come take a photo!`) : L('我在纽约的圣诞树下等你，来一起拍照', 'I\'m under the tree in New York. Come take a photo with me!');
}
// reloading the page must not look like being invited by yourself
export const isMine = id => mine().includes(id);
// WeChat cannot save or forward blob: pictures, so hand it the picture itself
export const dataUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

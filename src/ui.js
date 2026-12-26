import { WARDROBE, randomLook } from './avatar.js';
import { L, AND } from './lang.js';
import { inWeChat, dataUrl } from './wechat.js';

const $ = s => document.querySelector(s), touch = matchMedia('(pointer: coarse)').matches;
const button = (label, on, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = cls; b.onclick = on; return b; };
function press(box, b) {
  box.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b));
  if (b && box.id === 'spots' && box.scrollWidth > box.clientWidth) {
    box.scrollLeft += b.getBoundingClientRect().left - box.getBoundingClientRect().left + (b.offsetWidth - box.clientWidth) / 2;
  }
}

export function initUI(app) {
  let look = structuredClone(app.look), tab = 'coat', orient = app.facing, counting = 0, url = null, file = null, hintTimer = 0;
  const body = document.body, tabs = $('#dress .tabs'), opts = $('#dress .options');

  /* ----- wardrobe ----- */
  const drawOptions = () => {
    opts.replaceChildren();
    const w = WARDROBE[tab], item = look[tab];
    const styles = document.createElement('div'), c = document.createElement('div');
    const shade = tab === 'glove' ? document.createElement('output') : null;
    const updateShade = () => {
      if (!shade) return;
      const color = w.colors.find(([hex]) => item.color === hex)[1];
      shade.value = item.style === 'none' ? L('选色即可戴上', 'Pick a color to wear') : L('手套 · ', '') + color;
    };
    if (w.styles) {
      styles.className = w.styles.length > 8 ? 'styles many' : 'styles'; // a third row
      styles.setAttribute('role', 'group'); styles.setAttribute('aria-label', w.label + L('款式', ' style'));
      for (const [id, label] of w.styles) {
        const b = button(label, () => { item.style = id; app.dress(look); press(styles, b); updateShade(); });
        b.setAttribute('aria-pressed', item.style === id);
        styles.append(b);
      }
      if (shade) { styles.append(shade); updateShade(); }
      opts.append(styles);
    }
    c.className = 'swatches';
    c.setAttribute('role', 'group'); c.setAttribute('aria-label', tab === 'skin' ? w.label : w.label + L('颜色', ' color'));
    for (const [hex, label] of w.colors) {
      const b = button('', () => {
        item.color = hex;
        if (item.style === 'none') {
          const i = w.styles.findIndex(([id]) => id !== 'none');
          item.style = w.styles[i][0];
          press(styles, styles.children[i]);
        }
        app.dress(look); press(c, b); updateShade();
      });
      b.style.setProperty('--c', hex); b.setAttribute('aria-label', label); b.title = label;
      b.setAttribute('aria-pressed', item.color === hex); c.append(b);
    }
    opts.append(c);
  };
  for (const [id, w] of Object.entries(WARDROBE)) { const b = button(w.label, () => { tab = id; press(tabs, b); drawOptions(); }); b.setAttribute('aria-pressed', id === tab); tabs.append(b); }
  drawOptions();
  $('#shuffle').onclick = () => { look = randomLook(); app.dress(look); drawOptions(); };
  $('#name').value = app.name; $('#name').oninput = e => app.rename(e.target.value); $('#name').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) $('#enter').click(); };
  $('#lang').onclick = () => { app.keep(); switchLang(); };
  $('#enter').onclick = () => { document.activeElement?.blur(); app.enter(); };

  /* ----- plaza ----- */
  const hint = (t, ms = 0) => { clearTimeout(hintTimer); $('#hint').textContent = t; $('#hint').classList.toggle('on', !!t); if (ms) hintTimer = setTimeout(() => hint(''), ms); };
  let walked = false, seen = false, first = true;
  const guide = () => { if (walked && seen) return first && (first = false, hint('')); if (walked) hint(L('拖动画面，转头或抬头看树', 'Drag to look around, or up at the tree')); };
  const emotes = $('#emotes'); for (const [id, p] of Object.entries(app.poses)) if (!['idle', 'gaze'].includes(id)) emotes.append(button(p.label, () => { app.pose(id); toggle(false); }));
  const toggle = on => { emotes.hidden = !on; $('#emote').setAttribute('aria-expanded', on); };
  $('#emote').onclick = () => toggle(emotes.hidden); $('#change').onclick = () => { toggle(false); app.openDress(); }; $('#camera').onclick = () => { toggle(false); app.openPhoto(); };
  $('#snow').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); app.snow(on); };
  $('#music').setAttribute('aria-pressed', app.musicOn); $('#music').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); app.music(on); };

  const credit = $('#portal-credit'), portalText = credit.textContent, portalTitle = credit.title;
  const showSight = view => {
    const show = $('#sight-show');
    show.hidden = !view.showLabel;
    show.textContent = view.showLabel || '';
    const detail = $('#sight-detail');
    detail.hidden = !view.detailLabel;
    detail.textContent = view.detailLabel || '';
    $('#sights small').textContent = view.caption;
    $('#sights strong').textContent = view.name;
    const windows = view.photo === 'toy' || view.photo === 'fifth';
    credit.hidden = !windows && view.photo !== 'portal';
    credit.href = 'credits.html?lang=' + L('zh', 'en') + (windows ? '#windows' : '#portal');
    credit.textContent = windows ? L('橱窗摄影与授权', 'Window photo credits') : portalText;
    credit.title = windows ? L('橱窗摄影与授权', 'Window photo credits') : portalTitle;
  };
  $('#explore').onclick = () => { toggle(false); showSight(app.explore()); };
  $('#light').onclick = () => { toggle(false); who(null); hint(''); app.light(); }; $('#skip').onclick = app.skip;
  $('#sight-show').onclick = () => showSight(app.lightShow());
  $('#sight-detail').onclick = () => showSight(app.detailView());
  $('#sight-prev').onclick = () => showSight(app.stepView(-1));
  $('#sight-next').onclick = () => showSight(app.stepView(1));
  $('#walk-back').onclick = app.exitView;
  $('#shoot-here').onclick = app.photoFromView;

  /* ----- photo ----- */
  const spots = $('#spots'), poses = $('#poses'); let group = '';
  for (const s of [{ id: 'free', name: L('自由拍', 'Free camera') }, ...app.spots]) { const b = button(s.name, () => { press(spots, b); free(s.id === 'free'); app.spot(s.id); }); b.dataset.id = s.id; spots.append(b); }
  for (const [id, p] of Object.entries(app.poses)) { const b = button(p.label, () => { press(poses, b); app.pose(id); }); b.dataset.id = id; poses.append(b); }
  // your own camera: gestures everywhere, dials as well where there is a mouse
  const dials = {}; for (const [k, label, lo, hi] of [['dist', L('远近', 'Distance'), 1.2, 14], ['h', L('高低', 'Height'), 0.3, 7], ['oy', L('仰角', 'Tilt'), -0.45, 0.7]]) {
    const l = document.createElement('label'), i = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, step: 0.5 }), curve = k === 'oy' ? 1 : 2; l.append(label, i); $('#dials').append(l);
    i.oninput = () => { app.adjust(k, lo + (hi - lo) * (i.value / 100) ** curve); adjusted(); }; dials[k] = () => { i.value = 100 * ((app.frees()[k] - lo) / (hi - lo)) ** (1 / curve); };
  }
  let tried = false; const adjusted = () => { for (const k in dials) dials[k](); if (!tried) { tried = true; if (body.dataset.free) { group = ''; $('#with').textContent = ''; } } };
  const free = on => { on ? (body.dataset.free = '1') : delete body.dataset.free; group = on && !tried ? (touch ? L('单指旋转，双指缩放或平移', 'One finger turns, two zoom and move') : L('拖动旋转，滚轮缩放，右键拖动平移', 'Drag to turn, scroll to zoom, right-drag to move')) : ''; $('#with').textContent = group; requestAnimationFrame(() => { app.orient(orient); if (on) for (const k in dials) dials[k](); }); };
  $('#body').onclick = () => app.turnBody(); $('#reset').onclick = () => { app.resetFree(); for (const k in dials) dials[k](); };
  const turnLabel = () => { $('#turn').textContent = orient === 'land' ? L('切换竖版', 'Portrait') : L('切换横版', 'Landscape'); }; turnLabel();
  $('#turn').onclick = () => { orient = orient === 'land' ? 'port' : 'land'; turnLabel(); app.orient(orient); };
  const card = $('#card'); let busy = false, groupTimer = 0;
  const hintPhoto = t => { $('#with').textContent = t; clearTimeout(groupTimer); groupTimer = setTimeout(() => ($('#with').textContent = group), 2600); };
  const cancel = () => { counting && clearInterval(counting); counting = 0; $('#count').textContent = ''; $('#shutter').textContent = L('3 秒后拍照', 'Photo in 3s'); body.classList.remove('counting'); };
  $('#leave').onclick = () => { if (counting) app.snap(true); cancel(); app.closePhoto(); };
  $('#shutter').onclick = () => { app.arm(); if (counting) { app.snap(true); return cancel(); } app.snap(false); count(); };
  const count = by => {
    if (counting || card.open || busy) return; if (by) hintPhoto(L(`${by} 按下了快门`, `${by} pressed the shutter`));
    let n = 3; $('#count').textContent = n; $('#shutter').textContent = L('取消', 'Cancel'); body.classList.add('counting');
    counting = setInterval(() => { if (--n) return ($('#count').textContent = n); cancel(); app.click(); $('#flash').classList.add('on'); setTimeout(async () => { busy = true; try { const c = app.shoot(); requestAnimationFrame(() => $('#flash').classList.remove('on')); show(await c); } finally { busy = false; $('#flash').classList.remove('on'); } }, 90); }, 1000);
  };
  function show(c) {
    c.toBlob(async b => {
      if (!b) return hint(L('照片保存失败，请再拍一次', 'That photo didn\'t save. Please take another'), 4000);
      if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); file = new File([b], L('纽约圣诞夜.jpg', 'christmas-eve-in-new-york.jpg'), { type: 'image/jpeg' });
      card.querySelector('img').src = inWeChat ? await dataUrl(b) : url; $('#save').href = url; $('#save').download = file.name;
      const can = !inWeChat && !!navigator.canShare?.({ files: [file] }); $('#share').hidden = !can; $('#save').hidden = inWeChat; $('#again').classList.toggle('primary', inWeChat); card.querySelector('.tip').textContent = inWeChat ? L('长按图片可转发或保存，也可以截图', 'Press and hold the picture to send or save it, or take a screenshot') : touch ? L('也可以长按图片保存', 'You can also press and hold to save') : ''; card.showModal();
    }, 'image/jpeg', 0.93);
  }
  $('#again').onclick = () => card.close();
  $('#share').onclick = () => navigator.share({ files: [file], title: L('纽约圣诞夜', 'Christmas Eve in New York') }).catch(e => { if (e.name !== 'AbortError') card.querySelector('.tip').textContent = L('分享失败，请下载明信片后再试', 'Sharing didn\'t work. Download the postcard and try again'); });

  /* ----- other people ----- */
  let toastId = null, toastTimer = 0, whoId = null, crowdText = '';
  const toast = (id, text, label, act, ms = 9000) => { toastId = id; clearTimeout(toastTimer); const t = $('#toast'); t.replaceChildren(Object.assign(document.createElement('span'), { textContent: text })); if (label) t.append(button(label, () => { hideToast(); act(); }, 'primary')); t.classList.add('on'); t.inert = false; toastTimer = setTimeout(hideToast, ms); };
  const hideToast = () => { toastId = null; clearTimeout(toastTimer); $('#toast').classList.remove('on'); $('#toast').inert = true; };
  const who = (id, name) => { whoId = id; $('#who').hidden = !id; if (id) { toggle(false); $('#who b').textContent = name; } };
  $('#hello').onclick = () => { app.greet(whoId); who(null); }; $('#invite').onclick = () => { const id = whoId; who(null); app.invite(id); };
  $('#mute').onclick = () => { app.mute(whoId); who(null); toast(null, L('已隐藏，本次游览不会再看到这位游客', 'Hidden. You won\'t see this visitor again this time'), '', null, 3000); };

  /* ----- inviting friends ----- */
  // one picture, one thing to do: hold it down in WeChat, share it from a phone, copy the link on a computer
  const party = $('#party'), say = t => { party.querySelector('p').textContent = t; }, sharing = !inWeChat && touch && !!navigator.share; let cardUrl = null, link = '';
  const how = inWeChat ? L('长按图片，发给朋友', 'Press and hold to send to a friend') : L('朋友打开链接，就能来到你身边', 'Friends who open the link appear next to you');
  const bring = async () => { // opens at once; the first card can take a few seconds to draw on a slow machine
    if (party.open) return; toggle(false); who(null); link = app.link(); const img = party.querySelector('img'); img.removeAttribute('src'); say(L('正在制作邀请卡…', 'Making your invitation…'));
    party.showModal(); $('#send').focus({ focusVisible: false }); await new Promise(r => setTimeout(r, 60));
    app.inviteCard(link).toBlob(async b => { if (!b) return say(how); if (cardUrl) URL.revokeObjectURL(cardUrl); cardUrl = URL.createObjectURL(b); $('#save-card').href = cardUrl; img.src = inWeChat ? await dataUrl(b) : cardUrl; say(how); }, 'image/jpeg', 0.92);
  };
  $('#send').textContent = sharing ? L('发给朋友', 'Send to friends') : L('复制链接', 'Copy link'); $('#send').hidden = inWeChat; $('#save-card').hidden = inWeChat || touch;
  $('#bring').onclick = $('#bring2').onclick = $('#crowd').onclick = bring; $('#party-close').onclick = () => party.close(); party.onclick = e => { if (e.target === party) party.close(); };
  const copy = async () => { try { await navigator.clipboard.writeText(link); say(L('链接已复制，发给朋友吧', 'Link copied. Send it to a friend')); } catch { prompt(L('复制链接发给朋友', 'Copy this link and send it to a friend'), link); } };
  $('#send').onclick = () => sharing ? navigator.share({ title: L('纽约圣诞夜', 'Christmas Eve in New York'), text: L('我在洛克菲勒中心的圣诞树下等你，来一起拍张照！', 'I\'m under the Christmas tree at Rockefeller Center. Come take a photo with me!'), url: link }).catch(e => { if (e.name !== 'AbortError') copy(); }) : copy();
  if (app.guest) { body.dataset.guest = '1'; $('#dress header p').textContent = L('朋友在树下等你，换好装去会合吧。', 'Your friend is waiting by the tree. Get dressed and go!'); $('#enter').textContent = L('去找朋友', 'Find my friend'); }

  return {
    toast, who, count, cancel,
    came(name) { if (party.open) say(L(`${name} 来了，就在你身边`, `${name} is here, right next to you`)); if (body.dataset.mode === 'photo') hintPhoto(L(`${name} 来了`, `${name} is here`)); },
    forget(here) { if (whoId && !here(whoId)) who(null); if (toastId && !here(toastId)) hideToast(); },
    together(names) { if (body.dataset.free) return; group = names.length ? L(`和 ${names.length > 2 ? `${names.slice(0, 2).join('、')} 等 ${names.length} 人` : names.join('、')} 一起`, `With ${names.length > 2 ? `${names.slice(0, 2).join(', ')} + ${names.length - 2}` : names.join(' and ')}`) : ''; $('#with').textContent = group; },
    crowd(s, online, here) {
      const t = s === 'live' ? L(`在线 ${online} 人 · 本场 ${here} 人`, `${online} online · ${here} here`) : s === 'connecting' ? L('连接中', 'Connecting') : s === 'full' ? L('广场已满，请稍后再试', 'Plaza full. Try later') : s === 'offline' ? L('已离线，仍可拍照', 'Offline. Photos still work') : '';
      if (t !== crowdText) { crowdText = t; $('#crowd').textContent = t; } $('#crowd').hidden = !t; $('#crowd').disabled = s !== 'live'; $('#crowd').title = s === 'live' ? L('邀请朋友', 'Invite friends') : ''; $('#bring').hidden = $('#bring2').hidden = s !== 'live';
    },
    mode(m) {
      hideToast(); who(null);
      body.dataset.mode = m; for (const [id, on] of [['#dress', m === 'dress'], ['#walk', m === 'walk'], ['#photo', m === 'photo'], ['#sights', m === 'view']]) $(id).inert = !on;
      if (m !== 'walk') hint(''); else if (!walked) hint(touch ? L('轻点地面走过去', 'Tap the ground to walk') : L('点击地面或按方向键移动', 'Click the ground or use the arrow keys'));
    },
    moved() { if (!walked) { walked = true; guide(); } }, looked() { if (!seen) { seen = true; guide(); } },
    near(s) { const t = s ? L(innerWidth <= 480 ? `${s.name}拍照` : `在「${s.name}」拍照`, innerWidth <= 480 ? 'Photo spot' : `Photo spot: ${s.name}`) : L('在这里拍照', innerWidth <= 480 ? 'Photo' : 'Take a photo'); if ($('#camera').textContent !== t) $('#camera').textContent = t; },
    // the tree lighting: 'mine' clears the screen for the show, 'all' keeps the controls
    ceremony(kind) { if (kind === 'mine') hideToast(); kind ? (body.dataset.show = kind) : delete body.dataset.show; delete body.dataset.fire; $('#countdown').textContent = ''; },
    fireworks() { if (!body.dataset.fire) body.dataset.fire = 1; }, // the moment for a photo: offer it
    countdown(n) { const c = $('#countdown'); c.textContent = n || ''; c.classList.remove('beat'); void c.offsetWidth; if (n) c.classList.add('beat'); },
    quiet: () => !$('#toast').classList.contains('on') && !party.open,
    adjusted, photo(id, pose) { free(id === 'free'); press(spots, spots.querySelector(`[data-id=${id}]`)); press(poses, poses.querySelector(`[data-id=${pose}]`)); },
    photoArea() { const b = $('#photo .controls').getBoundingClientRect(), top = $('#leave').getBoundingClientRect().bottom + 10; if (innerHeight <= 520 && innerWidth > innerHeight) return { x: 16, y: top, w: b.left - 30, h: innerHeight - top - 12 }; return { x: 16, y: top, w: innerWidth - 32, h: Math.max(120, b.top - top - 14) }; },
    frame(f) { Object.assign($('#frame').style, { left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: f.h + 'px' }); },
    escape() { if (!card.open) $('#leave').click(); },
  };
}

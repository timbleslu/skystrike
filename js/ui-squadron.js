/* SKYSTRIKE — ui-squadron.js: the squadron screen: name, colour, emblem, tail code, sky at home, callsign and the rivals shot down. */
import { settings } from './prefs.js';
import { metaText, t, tf } from './i18n.js';
import { audio } from './audio.js';
import { buyPatch, EMBLEMS, emblemUnlocked, meta, sanitizeCallsign, setCallsign, setEmblem } from './meta.js';
import { rival } from './enemies/rival.js';
import { OPERATIONS } from './opmap.js';
import { homeSky, showSquadronSky, skyOpen } from './backdrop.js';
import { COLOURS, EMBLEM_ART, squadColour, squadName, tailCode } from './squadron.js';
import { g, showBanner } from './ui-hud.js';
import { presentJet, selectJet } from './ui-hangar.js';
import { refreshBar } from './ui-shell.js';
import { changeSetting, updateSpHud } from './ui-settings.js';

export function emblemIcon(id) { return '<svg viewBox="0 0 100 100" aria-hidden="true"><path fill-rule="evenodd" d="' + EMBLEM_ART[id] + '"/></svg>'; }

/* The buttons and the bar wear the colour at once, the jet as soon as it is built again. */
export function applySquadron() {
  document.documentElement.style.setProperty('--squad', squadColour());
  refreshBar();
}
function repaint() {
  applySquadron();
  selectJet(settings.selectedJet);
  renderSquadron();
}
export function renderSquadron() {
  g('squadName').value = squadName();
  g('squadName').style.setProperty('--len', String(squadName().length));
  g('squadCode').value = tailCode();
  g('callsignInput').value = meta?.callsign || '';
  g('callsignInput').placeholder = t('pilot.placeholder');
  g('squadColours').innerHTML = ['painted', ...COLOURS].map(c =>
    '<button data-colour="' + c + '" class="' + (settings.squadColour === c ? 'on' : '') + (c === 'painted' ? ' painted' : '') + '" style="--c:' + c + '" aria-label="' + (c === 'painted' ? t('squad.painted') : c) + '"></button>').join('');
  g('squadPainted').textContent = settings.squadColour === 'painted' ? t('squad.painted') : '';
  g('emblemGrid').innerHTML = EMBLEMS.map(em => {
    const open = emblemUnlocked(em.id, meta);
    const note = open ? t('emblem.' + em.id) : em.gate === 'sp' ? tf('squad.cost', { c: em.cost }) : metaText({ id: 'ach.' + em.ach }, 'name');
    return '<button data-emblem="' + em.id + '" class="' + (meta?.emblem === em.id ? 'on' : '') + (open ? '' : ' locked') + '">' + emblemIcon(em.id) + note + '</button>';
  }).join('');
  g('homeSkies').innerHTML = OPERATIONS.map((op, i) => {
    const open = skyOpen(op.id);
    return '<button data-sky="' + op.id + '" class="' + (homeSky() === op.id ? 'on' : '') + (open ? '' : ' locked') + '"' + (open ? '' : ' aria-disabled="true"') + '><i class="sky-' + op.id + '"></i>' +
      (open ? t(op.nameKey) : tf('squad.finishAct', { n: i + 1 })) + '</button>';
  }).join('');
  renderKillBoard();
}
export function renderKillBoard() {
  const board = rival?.board || [];
  g('rbList').innerHTML = board.length
    ? board.slice(-3).reverse().map(b => '<div><b>' + b.name + '</b> <span class="quiet">' + b.jetName + ', ' + tf('hud.killRow', { lv: b.level, wv: b.wave }) + '</span></div>').join('')
    : '<span class="quiet">' + t('hangar.noRivals') + '</span>';
}
function chooseEmblem(id) {
  const { gate, ach } = EMBLEMS.find(e => e.id === id);
  if (!emblemUnlocked(id, meta)) {
    if (gate === 'ach') { audio.ui('deny'); showBanner(tf('pilot.needAch', { a: metaText({ id: 'ach.' + ach }, 'name') })); return; }
    if (!buyPatch(id)) { audio.ui('deny'); showBanner(t('meta.needSp')); return; }
    updateSpHud();
    audio.ui('buy');
  } else audio.ui('equip');
  setEmblem(id);
  repaint();
}
function chooseSky(id) {
  if (!skyOpen(id)) { audio.ui('deny'); return; }
  changeSetting('homeSky', id);
  showSquadronSky();
  presentJet('squadStage');
  renderSquadron();
  audio.ui('select');
}
export function bindSquadron() {
  const panel = g('squadron');
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.colour) { changeSetting('squadColour', b.dataset.colour); repaint(); audio.ui('paint'); }
    else if (b.dataset.emblem) chooseEmblem(b.dataset.emblem);
    else if (b.dataset.sky) chooseSky(b.dataset.sky);
  });
  const field = (id, save) => {
    const input = g(id);
    input.addEventListener('change', () => { save(input.value); repaint(); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
  };
  field('squadName', v => changeSetting('squadName', v));
  field('squadCode', v => changeSetting('tailCode', v));
  field('callsignInput', v => setCallsign(sanitizeCallsign(v)));
  applySquadron();
}

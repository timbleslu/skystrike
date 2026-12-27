/* SKYSTRIKE — ui-shell.js: the bar over every menu and the way from one part of the menus to another. */
import { game } from './state.js';
import { audio } from './audio.js';
import { meta } from './meta.js';
import { squadName } from './squadron.js';
import { hideBackdrop, moveBackdrop, refreshBackdrop, showHome, showSquadronSky } from './backdrop.js';
import { g, isShown } from './ui-hud.js';
import { currentScreen, showScreen } from './nav.js';
import { closeJetFile, closeManual, drawPreview, openSettings, openUpgrades, presentJet } from './ui-hangar.js';
import { openCampaign } from './ui-campaign.js';
import { openQuick } from './ui-flow.js';
import { emblemIcon, renderSquadron } from './ui-squadron.js';

/* What a tap on the bar does. */
const PLACES = {
  hangar: showHangar,
  campaign: () => openCampaign(),
  quick: () => openQuick(),
  upgrades: () => openUpgrades(),
  settings: () => openSettings(),
  squadron: showSquadron,
};
export function goTo(place) {
  closeJetFile();
  if (isShown('manual')) closeManual(true);
  PLACES[place]();
  audio.ui(place === 'settings' || place === 'campaign' ? 'open' : 'tab');
}
export function showHangar() {
  showScreen('hangar');
  showHome();
  presentJet();
}
function showSquadron() {
  showScreen('squadron');
  showSquadronSky();
  renderSquadron();
  presentJet('squadStage');
}
export function bindBar() {
  g('bar').addEventListener('click', e => {
    const place = e.target.closest('[data-go]')?.dataset.go;
    if (place) goTo(place);
  });
  addEventListener('resize', refreshBackdrop);
}
/* Name, points and place in the bar. */
export function refreshBar() {
  g('barCallsign').textContent = meta?.callsign || squadName();
  g('barEmblem').innerHTML = emblemIcon(meta?.emblem || 'wings');
}
/** The bar stands over the menus only, with the open one marked. */
export function syncBar() {
  const place = game.state !== 'hangar' ? '' : isShown('manual') ? 'settings' : currentScreen;
  g('bar').classList.toggle('show', !!place);
  for (const b of g('bar').querySelectorAll('[data-go]')) b.classList.toggle('on', b.dataset.go === place && !b.classList.contains('logo'));
}
/** Once per picture. False: the world behind the menus needs no new picture this time. */
export function drawMenus(dt) {
  if (game.state === 'playing') { hideBackdrop(); return true; }
  if (['hangar', 'squadron', 'levelCleared', 'gameover'].includes(currentScreen)) drawPreview(dt);
  return moveBackdrop(dt);
}

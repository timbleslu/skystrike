// Start with an existing player's save. Each control should update only its own key.
import { launchGame, bootToHangar } from './lib/boot.mjs';
import assert from 'node:assert/strict';

const { page, port, close } = await launchGame({
  initScript: () => {
    localStorage.setItem('skystrike_settings', JSON.stringify({
      volume: 0.36, muted: true, aimStrength: 7, selectedJet: 0, controlScheme: 'pointer',
      mobileControl: 'touch', gfxQuality: 'medium', lang: 'KO', unitSystem: 'metric', hudScale: 0.8, uiScale: 1.15
    }));
    const raf = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = fn => fn.name === 'animate' ? 0 : raf(fn);
  }
});
try {
  await bootToHangar(page, { port, mode: 'hide' });
  const result = await page.evaluate(() => {
    saveSettings();
    const read = () => JSON.parse(store.get('skystrike_settings'));
    const saved = read(), changes = {};
    for (const id of ['setMute', 'setAimAssist', 'setMouseFlight', 'setHaptics', 'setWingman', 'setAutoLock',
      'setGunLead', 'setInvert', 'setDevUnlock', 'setRival', 'setGroundWar', 'setDevUnlockLevels']) {
      const before = read();
      g(id).click();
      const after = read();
      changes[id] = Object.keys(before).filter(key => after[key] !== before[key]);
    }
    const sliders = { setVol: 65, setAimStrength: 2, setSens: 130, setBtnOpacity: 70 };
    for (const [id, value] of Object.entries(sliders)) {
      g(id).value = value;
      g(id).dispatchEvent(new Event('input'));
    }
    return { saved, changes, after: read(), missing: SETTINGS.filter(row => !(row.key in saved)).map(row => row.key) };
  });
  assert.deepEqual(result.missing, []);
  const toggles = ['muted', 'aimAssist', 'mouseFlight', 'haptics', 'startWingman', 'autoLock',
    'gunLead', 'invertY', 'devUnlockAll', 'rivalEnabled', 'groundWar', 'devUnlockLevels'];
  assert.deepEqual(Object.values(result.changes), toggles.map(key => [key]));
  const loaded = { controlScheme: 'pointer', unitSystem: 'metric', aimStrength: 5, volume: 0.36, gfxQuality: 'medium' };
  const changed = { muted: false, volume: 0.65, aimStrength: 2, controlSensitivity: 1.3, buttonOpacity: 0.7 };
  for (const [key, value] of Object.entries(loaded)) assert.equal(result.saved[key], value, key);
  for (const [key, value] of Object.entries(changed)) assert.equal(result.after[key], value, key);
  console.log('Save round trip passed for every registry key, 12 toggles and 4 sliders.');
} finally { await close(); }

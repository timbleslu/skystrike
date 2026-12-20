// Run the same slot and spacing checks for built-in and content-pack formations.
export async function checkFormation(page, count, type) {
  const setup = await page.evaluate(({ count, type }) => {
    opMode = false;
    startGame(0);
    updatePlayer = function () {};
    if (player) { player.hp = 1e9; player.invuln = 999; if (player.vel) player.vel.set(0, 0, 0); }
    pendingSpawns.length = 0; enemies.length = 0;
    const leader = spawnFighterFormation(count, type);
    const followers = enemies.filter(e => e.formation);
    return {
      total: enemies.length,
      followers: followers.length,
      type: followers[0] && followers[0].formation.type,
      leaderHasFormation: !!(leader && leader.formation),
      dist0: Math.round(leader ? leader.group.position.distanceTo(player.group.position) : 0),
    };
  }, { count, type });

  await page.waitForTimeout(3500);

  const R = await page.evaluate(({ count, type }) => {
    const out = [];
    const ok = (name, cond) => out.push({ name, pass: !!cond });

    const followers = enemies.filter(e => e.alive && e.formation);
    const leader = enemies.find(e => e.alive && e.type === 'fighter' && !e.formation);
    ok('leader alive + flying NORMAL AI (carries no e.formation)', !!leader && !leader.formation);
    ok(type + ' followers still holding formation', followers.length === count - 1);

    const lf = fwdQ(leader.logicQuat, new THREE.Vector3());
    const right = new THREE.Vector3().copy(lf).cross(UPV); if (right.lengthSq() > 1e-6) right.normalize();
    let maxErr = 0;
    for (const f of followers) {
      const off = f.formation.offset;
      const slot = new THREE.Vector3().copy(leader.group.position).addScaledVector(right, off.x).addScaledVector(lf, -off.z);
      const err = slot.distanceTo(f.group.position);
      if (err > maxErr) maxErr = err;
    }
    ok('every follower within tolerance of its slot (formation HELD): maxErr=' + Math.round(maxErr) + ' < 600', maxErr < 600);

    const jets = [leader].concat(followers);
    let diam = 0;
    for (let i = 0; i < jets.length; i++) for (let j = i + 1; j < jets.length; j++) {
      const d = jets[i].group.position.distanceTo(jets[j].group.position);
      if (d > diam) diam = d;
    }
    ok('formation is a tight cluster (diameter ' + Math.round(diam) + ' << scattered) < 2200', diam < 2200);

    const leaderDist = leader.group.position.distanceTo(player.group.position);
    if (type === 'vee') ok('held clear of engage range (leader dist ' + Math.round(leaderDist) + ' > ' + FORMATIONS.vee.engageRange + ')', leaderDist > FORMATIONS.vee.engageRange);

    const c = new THREE.Vector3();
    for (const e of jets) c.add(e.group.position);
    c.multiplyScalar(1 / jets.length);
    const dir = new THREE.Vector3().copy(c).sub(player.group.position); if (dir.lengthSq() > 1e-6) dir.normalize();
    dirToQuat(dir, player.group.quaternion);
    if (player.logicQuat) dirToQuat(dir, player.logicQuat);
    ['langSelect', 'onboard', 'manual', 'touchControls', 'hangar', 'gameover'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });

    return out;
  }, { count, type });

  return { setup, R };
}

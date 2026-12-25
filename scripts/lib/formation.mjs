// Run the same slot and spacing checks for built-in and content-pack formations.
// The player is parked while four simulated seconds pass at a fixed step, so the result does not depend on frame rate.
export async function checkFormation(page, count, type) {
  return page.evaluate(({ count, type }) => {
    let seed = 7;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    opMode = false;
    startGame(0);
    const parked = player.group.position.clone();
    pendingSpawns.length = 0; enemies.length = 0;
    const leader = spawnFighterFormation(count, type);
    const followers = enemies.filter(e => e.formation);
    const setup = {
      total: enemies.length,
      followers: followers.length,
      type: followers[0] && followers[0].formation.type,
      leaderHasFormation: !!(leader && leader.formation),
      dist0: Math.round(leader.group.position.distanceTo(parked)),
    };

    const right = new THREE.Vector3(), slot = new THREE.Vector3(), forward = new THREE.Vector3();
    const slotErrors = () => {
      fwdQ(leader.logicQuat, forward);
      right.copy(forward).cross(UPV).normalize();
      return followers.map(f => {
        const off = f.formation ? f.formation.offset : { x: 0, z: 0 };
        slot.copy(leader.group.position).addScaledVector(right, off.x).addScaledVector(forward, -off.z);
        return slot.distanceTo(f.group.position);
      });
    };
    const DT = 1 / 60, settled = [];
    for (let i = 0; i < 4 / DT; i++) {
      player.hp = 1e9; player.invuln = 999;
      leader.hp = 1e9; for (const f of followers) f.hp = 1e9;   // the player's escorts shoot back
      player.group.position.copy(parked);
      stepFlight(DT);
      if (i * DT > 2) settled.push(Math.max(...slotErrors()));
    }

    const R = [];
    const ok = (name, cond) => R.push({ name, pass: !!cond });
    const mean = settled.reduce((sum, err) => sum + err, 0) / settled.length;
    ok('leader alive + flying NORMAL AI (carries no e.formation)', leader.alive && !leader.formation);
    ok(type + ' followers still holding formation', followers.every(f => f.alive && f.formation));
    ok('followers settle on their slots: mean worst error ' + Math.round(mean) + ' < 200', mean < 200);

    const jets = [leader].concat(followers);
    let diam = 0;
    for (const a of jets) for (const b of jets) diam = Math.max(diam, a.group.position.distanceTo(b.group.position));
    ok('formation is a tight cluster (diameter ' + Math.round(diam) + ' << scattered) < 1500', diam < 1500);
    const leaderDist = leader.group.position.distanceTo(player.group.position);
    ok('held clear of engage range (leader dist ' + Math.round(leaderDist) + ' > ' + FORMATIONS[type].engageRange + ')', leaderDist > FORMATIONS[type].engageRange);

    // Point the camera at the group for the picture.
    const center = new THREE.Vector3();
    for (const e of jets) center.addScaledVector(e.group.position, 1 / jets.length);
    dirToQuat(center.sub(player.group.position).normalize(), player.group.quaternion);
    ['langSelect', 'onboard', 'manual', 'touchControls', 'hangar', 'gameover'].forEach(id => { document.getElementById(id).style.display = 'none'; });
    return { setup, R };
  }, { count, type });
}

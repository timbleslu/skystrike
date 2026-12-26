/* SKYSTRIKE — vec.js: shared scratch vectors and direction helpers. */
import * as THREE from '../vendor/three.module.min.js';

// Scratch: overwritten by any call, so never keep a result in one across a call that may use it too.
// A function whose caller may pass one of these as an argument needs its own private scratch.
export const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new THREE.Vector3(),
      t4 = new THREE.Vector3(), t5 = new THREE.Vector3(), tA = new THREE.Vector3();
export const tLead = new THREE.Vector3();   // interceptPoint `out` for hot callers (consumed immediately)
export const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const m4 = new THREE.Matrix4();

export const ZERO = new THREE.Vector3(0, 0, 0), UPV = new THREE.Vector3(0, 1, 0), ZAX = new THREE.Vector3(0, 0, 1);

export function fwdOf(o, out) { return (out || new THREE.Vector3()).set(0, 0, -1).applyQuaternion(o.quaternion); }
export function rightOf(o, out) { return (out || new THREE.Vector3()).set(1, 0, 0).applyQuaternion(o.quaternion); }
export function upOf(o, out) { return (out || new THREE.Vector3()).set(0, 1, 0).applyQuaternion(o.quaternion); }
export function fwdQ(qq, out) { return (out || new THREE.Vector3()).set(0, 0, -1).applyQuaternion(qq); }
export function dirToQuat(dir, out) { m4.lookAt(ZERO, dir, UPV); return (out || new THREE.Quaternion()).setFromRotationMatrix(m4); }
/* A thing of the fight is a place and a direction to the rules. What hangs there is up to view.js. */
export function placeAt(pos) { const place = new THREE.Object3D(); place.position.copy(pos); return place; }

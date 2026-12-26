import * as THREE from 'three';

var JOINTS = [
  'root','hip','spine','spine1','spine2','neck','head','head_end','jaw','jaw_end',
  'lCollar','lShldr','lForeArm','lHand','lThumb1','lThumb2','lIndex1','lIndex2','lMid1','lMid2',
  'rCollar','rShldr','rForeArm','rHand','rThumb1','rThumb2','rIndex1','rIndex2','rMid1','rMid2',
  'lRing1','lRing2','lPinky1','lPinky2','rRing1','rRing2','rPinky1','rPinky2','lCollar_end','rCollar_end',
  'lButtock','lThigh','lShin','lFoot','lToe','lThigh_end','lShin_end','lFoot_end','lToe_end','lLeg_extra',
  'rButtock','rThigh','rShin','rFoot','rToe','rThigh_end','rShin_end','rFoot_end','rToe_end','rLeg_extra'
];
for (var i = JOINTS.length; i < 166; i++) JOINTS.push('joint_' + i);

var PARENTS = {
  0:-1, 1:0, 2:1, 3:2, 4:3, 5:4, 6:5, 7:6, 8:6, 9:8,
  10:4, 11:10, 12:11, 13:12, 14:13, 15:14, 16:13, 17:16, 18:13, 19:18,
  20:4, 21:20, 22:21, 23:22, 24:23, 25:24, 26:22, 27:26, 28:22, 29:28,
  30:13, 31:30, 32:13, 33:32, 34:22, 35:34, 36:22, 37:36,
  38:10, 39:20,
  40:1, 41:40, 42:41, 43:42, 44:43, 45:41, 46:42, 47:43, 48:44, 49:40,
  50:1, 51:50, 52:51, 53:52, 54:53, 55:51, 56:52, 57:53, 58:54, 59:50
};
for (var i = 60; i < 166; i++) PARENTS[i] = (i === 60) ? 0 : i - 1;

export var HEAD_Y = 1.585;

export function buildSkeleton() {
  var bones = [];
  for (var i = 0; i < 166; i++) {
    var b = new THREE.Bone();
    b.name = JOINTS[i];
    if (i === 0) b.position.set(0, HEAD_Y, 0);
    bones.push(b);
  }
  for (var i = 1; i < 166; i++) {
    var p = PARENTS[i];
    if (p >= 0) bones[p].add(bones[i]);
  }
  return new THREE.Skeleton(bones);
}

export function applyRigidWeights(geometry) {
  var count = geometry.attributes.position.count;
  var idx = new Uint16Array(count * 4);
  var w = new Float32Array(count * 4);
  for (var i = 0; i < count; i++) w[i * 4] = 1.0;
  geometry.setAttribute('skinIndex',  new THREE.BufferAttribute(idx, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(w,   4));
}

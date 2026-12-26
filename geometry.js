import * as THREE from 'three';
import { HEAD_Y, applyRigidWeights } from './skeleton.js';

var LAT = 48, LON = 64;
var RX = 0.08, RY = 0.10, RZ = 0.09;

function buildBaseArrays() {
  var verts = [], uvs = [];
  for (var i = 0; i <= LAT; i++) {
    var theta = Math.PI * i / LAT;
    for (var j = 0; j <= LON; j++) {
      var phi = 2 * Math.PI * j / LON;
      var x = RX * Math.sin(theta) * Math.cos(phi);
      var y = RY * Math.cos(theta);
      var z = RZ * Math.sin(theta) * Math.sin(phi);
      if (z < 0) z *= 0.85;
      verts.push(x, y + HEAD_Y, z);
      uvs.push(j / LON, 1 - i / LAT);
    }
  }
  var indices = [];
  for (var a = 0; a < LAT; a++) for (var b = 0; b < LON; b++) {
    var p = a * (LON + 1) + b, q = p + 1, r = p + (LON + 1), s = r + 1;
    indices.push(p, q, r, q, s, r);
  }
  return { verts: new Float32Array(verts), uvs: new Float32Array(uvs),
           indices: new Uint32Array(indices) };
}

// smooth helpers: every weight is a gaussian, so every slider reaches a
// broad band of vertices instead of depending on a vertex landing in a box
function gauss(v, c, s) {
  var d = (v - c) / s;
  return Math.exp(-0.5 * d * d);
}
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

function buildMorphDeltas(base) {
  var n = base.length / 3;
  var d = {};
  var make = function () { return new Float32Array(n * 3); };

  // smooth region weights in normalised head space
  function eyeW(nx, ny) {
    return Math.max(gauss(nx, 0.45, 0.28) + gauss(nx, -0.45, 0.28), 0) * gauss(ny, 0.12, 0.22);
  }
  function browW(nx, ny) {
    return Math.max(gauss(nx, 0.42, 0.30) + gauss(nx, -0.42, 0.30), 0) * gauss(ny, 0.42, 0.20);
  }
  function noseW(nx, ny) { return gauss(nx, 0, 0.30) * gauss(ny, -0.15, 0.30); }
  function mouthW(nx, ny) { return gauss(nx, 0, 0.45) * gauss(ny, -0.62, 0.20); }
  function earW(nx, ny) { return gauss(Math.abs(nx), 1.0, 0.22) * gauss(ny, 0.0, 0.45); }
  function jawW(nx, ny) { return gauss(ny, -0.55, 0.35) * Math.abs(nx); }
  function neckW(ny) { return gauss(ny, -1.0, 0.22); }
  function hairW(nx, ny) { return gauss(ny, 0.85, 0.35); }

  var keys = {
    jaw_width: function (i, nx, ny, nz, o) { o[0] = 0.020 * Math.sign(nx || 1) * jawW(nx, ny); },
    face_length: function (i, nx, ny, nz, o) { o[1] = 0.020 * ny; },
    chin_shape: function (i, nx, ny, nz, o) {
      var w = gauss(ny, -0.85, 0.25) * clamp01(nz + 0.2);
      o[2] = 0.018 * w; o[1] = -0.012 * w;
    },
    cheekbones: function (i, nx, ny, nz, o) {
      var w = gauss(ny, -0.10, 0.30) * gauss(Math.abs(nx), 0.75, 0.35) * clamp01(nz + 0.3);
      o[0] = 0.012 * Math.sign(nx || 1) * w;
    },
    forehead: function (i, nx, ny, nz, o) {
      o[2] = 0.012 * gauss(ny, 0.70, 0.28) * clamp01(nz + 0.2);
    },
    face_width: function (i, nx, ny, nz, o) {
      o[0] = 0.015 * Math.sign(nx || 1) * gauss(ny, 0, 0.70);
    },
    jaw_roundness: function (i, nx, ny, nz, o) {
      o[2] = 0.012 * gauss(ny, -0.70, 0.25) * clamp01(nz + 0.2) * gauss(nx, 0, 0.6);
    },

    eye_size: function (i, nx, ny, nz, o) {
      var w = eyeW(nx, ny);
      o[0] = -0.008 * Math.sign(nx || 1) * w * (1 - Math.abs(nx));
      o[1] = 0.006 * (ny > 0.12 ? 1 : -1) * w;
    },
    eye_spacing: function (i, nx, ny, nz, o) { o[0] = 0.012 * Math.sign(nx || 1) * eyeW(nx, ny); },
    eye_tilt: function (i, nx, ny, nz, o) { o[1] = 0.006 * Math.sign(nx || 1) * eyeW(nx, ny); },
    eye_shape: function (i, nx, ny, nz, o) {
      o[1] = 0.005 * (ny > 0.12 ? 1 : -0.6) * eyeW(nx, ny);
    },
    eyelid_type: function (i, nx, ny, nz, o) {
      o[2] = 0.004 * eyeW(nx, ny) * clamp01((ny - 0.10) * 8);
    },

    brow_thickness: function (i, nx, ny, nz, o) {
      o[1] = 0.004 * (ny > 0.42 ? 1 : -1) * browW(nx, ny);
    },
    brow_angle: function (i, nx, ny, nz, o) {
      o[1] = 0.005 * (Math.abs(nx) < 0.45 ? 1 : -1) * browW(nx, ny);
    },
    brow_shape: function (i, nx, ny, nz, o) {
      o[2] = 0.003 * browW(nx, ny) * (ny > 0.42 ? 1 : -0.5);
    },

    nose_width: function (i, nx, ny, nz, o) {
      var w = noseW(nx, ny);
      o[2] = 0.015 * w;
      o[0] = 0.010 * Math.sign(nx || 1) * w;
    },
    nose_length: function (i, nx, ny, nz, o) {
      o[1] = -0.010 * noseW(nx, ny) * (ny < 0 ? 1 : 0.4);
    },
    nose_bridge: function (i, nx, ny, nz, o) {
      o[2] = 0.012 * noseW(nx, ny) * clamp01(ny * 4);
    },
    nose_tip: function (i, nx, ny, nz, o) {
      o[2] = 0.014 * noseW(nx, ny) * clamp01(-ny * 4);
    },
    nostrils: function (i, nx, ny, nz, o) {
      o[0] = 0.010 * Math.sign(nx || 1) * noseW(nx, ny) * clamp01(-ny * 6);
    },

    mouth_width: function (i, nx, ny, nz, o) { o[0] = 0.015 * Math.sign(nx || 1) * mouthW(nx, ny); },
    lip_thickness: function (i, nx, ny, nz, o) { o[2] = 0.008 * mouthW(nx, ny); },
    lip_shape: function (i, nx, ny, nz, o) {
      o[1] = 0.004 * (ny > -0.62 ? 1 : -1) * mouthW(nx, ny);
    },
    smile: function (i, nx, ny, nz, o) {
      o[1] = 0.006 * Math.sign(nx || 1) * Math.abs(nx) * mouthW(nx, ny);
    },

    ear_size: function (i, nx, ny, nz, o) {
      var w = earW(nx, ny);
      o[0] = 0.012 * Math.sign(nx || 1) * w;
      o[1] = 0.010 * Math.sign(ny || 1) * w;
    },
    ear_protrusion: function (i, nx, ny, nz, o) {
      o[0] = 0.010 * Math.sign(nx || 1) * earW(nx, ny);
    },

    neck_width: function (i, nx, ny, nz, o) {
      o[0] = 0.010 * Math.sign(nx || 1) * neckW(ny);
    },
    neck_length: function (i, nx, ny, nz, o) { o[1] = -0.012 * neckW(ny); },

    hair_volume: function (i, nx, ny, nz, o) {
      var w = hairW(nx, ny);
      o[2] = 0.010 * w; o[1] = 0.006 * w;
    },
    hair_length: function (i, nx, ny, nz, o) {
      var w = gauss(ny, 0.55, 0.55);
      o[1] = 0.014 * w; o[2] = 0.008 * w * clamp01(nz + 0.2);
    },
    hair_style: function (i, nx, ny, nz, o) {
      var w = hairW(nx, ny);
      o[0] = 0.010 * Math.sign(nx || 1) * w;
    },
    beard_length: function (i, nx, ny, nz, o) {
      var w = gauss(ny, -0.85, 0.30) * clamp01(nz + 0.2);
      o[1] = -0.012 * w; o[2] = 0.008 * w;
    },
    beard_style: function (i, nx, ny, nz, o) {
      var w = gauss(ny, -0.70, 0.30) * gauss(Math.abs(nx), 0.7, 0.35);
      o[2] = 0.008 * w;
    }
  };

  var keyList = Object.keys(keys);
  var coords = new Float32Array(n * 4);
  for (var i = 0; i < n; i++) {
    coords[i * 4] = base[i * 3] / RX;
    coords[i * 4 + 1] = (base[i * 3 + 1] - HEAD_Y) / RY;
    coords[i * 4 + 2] = base[i * 3 + 2] / RZ;
    coords[i * 4 + 3] = 0;
  }
  for (var k = 0; k < keyList.length; k++) {
    var name = keyList[k], fn = keys[name];
    var arr = make();
    for (var v = 0; v < n; v++) {
      var tmp = [0, 0, 0];
      fn(v, coords[v * 4], coords[v * 4 + 1], coords[v * 4 + 2], tmp);
      arr[v * 3] = tmp[0]; arr[v * 3 + 1] = tmp[1]; arr[v * 3 + 2] = tmp[2];
    }
    d[name] = arr;
  }
  return d;
}

export function createHead(params) {
  var base = buildBaseArrays();
  var morphDeltas = buildMorphDeltas(base.verts);
  var geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(base.verts.slice(), 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(base.uvs, 2));
  geom.setIndex(new THREE.BufferAttribute(base.indices, 1));
  geom.computeVertexNormals();
  applyRigidWeights(geom);
  geom.userData.basePosition = { geom: geom, base: base.verts, morphDeltas: morphDeltas };
  applyMorphs(geom, params);
  return geom;
}

export function applyMorphs(geom, params) {
  var state = geom.userData.basePosition;
  var base = state.base, morphDeltas = state.morphDeltas;
  var pos = geom.attributes.position.array;
  pos.set(base);
  var keys = Object.keys(morphDeltas);
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    var delta = morphDeltas[key];
    var w = params[key] || 0;
    if (w === 0) continue;
    for (var i = 0; i < pos.length; i++) pos[i] += delta[i] * w;
  }
  geom.attributes.position.needsUpdate = true;
  geom.computeVertexNormals();
}

export function exposedMorphKeys(geom) {
  return Object.keys(geom.userData.basePosition.morphDeltas);
}

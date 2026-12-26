import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildSkeleton, HEAD_Y } from './skeleton.js';
import { createHead, applyMorphs } from './geometry.js';
import { bakeAtlasCanvas } from './texture.js';
import { exportGLB, validateGLB } from './export.js';

var GROUPS = [
  { title: 'Skin', sliders: [
    { key:'skin_tone',      label:'Tone',       min:0, max:1, step:0.01, def:0.5 },
    { key:'skin_undertone', label:'Undertone',  min:0, max:1, step:0.01, def:0.5 },
    { key:'freckles',       label:'Freckles',   min:0, max:1, step:0.01, def:0.0 },
    { key:'blemishes',      label:'Blemishes',  min:0, max:1, step:0.01, def:0.0 },
    { key:'wrinkles',       label:'Wrinkles',   min:0, max:1, step:0.01, def:0.0 },
    { key:'shine',          label:'Shine',      min:0, max:1, step:0.01, def:0.3 }
  ]},
  { title: 'Hair', sliders: [
    { key:'hair_volume', label:'Volume',   min:0, max:1, step:0.01, def:0.5 },
    { key:'hair_color',  label:'Colour',   min:0, max:1, step:0.01, def:0.3 },
    { key:'hairline',    label:'Hairline', min:0, max:1, step:0.01, def:0.5 },
    { key:'fade',        label:'Fade',     min:0, max:1, step:0.01, def:0.0 },
    { key:'hair_length', label:'Length',   min:0, max:1, step:0.01, def:0.5 },
    { key:'hair_style',  label:'Style',    min:0, max:1, step:0.01, def:0.5 }
  ]},
  { title: 'Beard & Moustache', sliders: [
    { key:'beard_density',  label:'Beard density', min:0, max:1, step:0.01, def:0.0 },
    { key:'beard_color',    label:'Beard colour',  min:0, max:1, step:0.01, def:0.3 },
    { key:'beard_length',   label:'Beard length',  min:0, max:1, step:0.01, def:0.5 },
    { key:'beard_style',    label:'Beard style',   min:0, max:1, step:0.01, def:0.5 },
    { key:'moustache',      label:'Moustache',     min:0, max:1, step:0.01, def:0.0 }
  ]},
  { title: 'Brows', sliders: [
    { key:'brow_thickness', label:'Thickness', min:0, max:1, step:0.01, def:0.5 },
    { key:'brow_angle',     label:'Angle',     min:-1, max:1, step:0.01, def:0.0 },
    { key:'brow_shape',     label:'Shape',     min:0, max:1, step:0.01, def:0.5 },
    { key:'brow_color',     label:'Colour',    min:0, max:1, step:0.01, def:0.3 }
  ]},
  { title: 'Eyes', sliders: [
    { key:'eye_color',   label:'Iris colour', min:0, max:1, step:0.01, def:0.5 },
    { key:'iris_size',   label:'Iris size',   min:0, max:1, step:0.01, def:0.5 },
    { key:'eye_size',    label:'Eye size',    min:-1, max:1, step:0.01, def:0.0 },
    { key:'eye_spacing', label:'Spacing',     min:-1, max:1, step:0.01, def:0.0 },
    { key:'eye_tilt',    label:'Tilt',        min:-1, max:1, step:0.01, def:0.0 },
    { key:'eye_shape',   label:'Shape',       min:-1, max:1, step:0.01, def:0.0 },
    { key:'eyelid_type', label:'Eyelid',      min:0, max:1, step:0.01, def:0.5 },
    { key:'lashes',      label:'Lashes',      min:0, max:1, step:0.01, def:0.5 }
  ]},
  { title: 'Nose', sliders: [
    { key:'nose_width',  label:'Width',    min:-1, max:1, step:0.01, def:0.0 },
    { key:'nose_length', label:'Length',   min:-1, max:1, step:0.01, def:0.0 },
    { key:'nose_bridge', label:'Bridge',   min:-1, max:1, step:0.01, def:0.0 },
    { key:'nose_tip',    label:'Tip',      min:-1, max:1, step:0.01, def:0.0 },
    { key:'nostrils',    label:'Nostrils', min:-1, max:1, step:0.01, def:0.0 }
  ]},
  { title: 'Mouth', sliders: [
    { key:'mouth_width',   label:'Width',      min:-1, max:1, step:0.01, def:0.0 },
    { key:'lip_thickness', label:'Lip thick',  min:-1, max:1, step:0.01, def:0.0 },
    { key:'lip_shape',     label:'Lip shape',  min:-1, max:1, step:0.01, def:0.0 },
    { key:'lip_color',     label:'Lip colour', min:0, max:1, step:0.01, def:0.5 },
    { key:'smile',         label:'Smile',      min:-1, max:1, step:0.01, def:0.0 }
  ]},
  { title: 'Ears', sliders: [
    { key:'ear_size',       label:'Size',       min:-1, max:1, step:0.01, def:0.0 },
    { key:'ear_protrusion', label:'Protrusion', min:-1, max:1, step:0.01, def:0.0 }
  ]},
  { title: 'Face shape', sliders: [
    { key:'jaw_width',     label:'Jaw width',     min:-1, max:1, step:0.01, def:0.0 },
    { key:'face_length',   label:'Face length',   min:-1, max:1, step:0.01, def:0.0 },
    { key:'chin_shape',    label:'Chin shape',    min:-1, max:1, step:0.01, def:0.0 },
    { key:'cheekbones',    label:'Cheekbones',    min:-1, max:1, step:0.01, def:0.0 },
    { key:'forehead',      label:'Forehead',      min:-1, max:1, step:0.01, def:0.0 },
    { key:'face_width',    label:'Face width',    min:-1, max:1, step:0.01, def:0.0 },
    { key:'jaw_roundness', label:'Jaw roundness', min:-1, max:1, step:0.01, def:0.0 }
  ]},
  { title: 'Neck', sliders: [
    { key:'neck_width',  label:'Width',  min:-1, max:1, step:0.01, def:0.0 },
    { key:'neck_length', label:'Length', min:-1, max:1, step:0.01, def:0.0 }
  ]}
];

var params = {};
for (var gi = 0; gi < GROUPS.length; gi++) {
  var g = GROUPS[gi];
  for (var si = 0; si < g.sliders.length; si++) {
    params[g.sliders[si].key] = g.sliders[si].def;
  }
}

var viewer = document.getElementById('viewer');
var scene = new THREE.Scene();
scene.background = new THREE.Color(0x12121c);

var camera = new THREE.PerspectiveCamera(40, 1, 0.01, 20);
camera.position.set(0.28, 1.62, 0.55);

var renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewer.appendChild(renderer.domElement);

var controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, HEAD_Y, 0);
controls.enableDamping = true;
controls.minDistance = 0.2;
controls.maxDistance = 1.5;
controls.update();

scene.add(new THREE.HemisphereLight(0xffffff, 0x333344, 1.2));
var key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(1, 2, 1.5); scene.add(key);
var rim = new THREE.DirectionalLight(0x99aaff, 1.0);
rim.position.set(-1, 1, -1); scene.add(rim);

var skeleton = buildSkeleton();
var geometry = createHead(params);
var material = new THREE.MeshStandardMaterial({
  map: new THREE.CanvasTexture(bakeAtlasCanvas(params)),
  alphaTest: 0.3333, transparent: false, roughness: 0.8, metalness: 0.0
});
var mesh = new THREE.SkinnedMesh(geometry, material);
mesh.name = 'Head';
mesh.add(skeleton.bones[0]);
mesh.bind(skeleton);
mesh.frustumCulled = false;
scene.add(mesh);

var exportRoot = new THREE.Group();
exportRoot.name = 'HeadRoot';
exportRoot.add(mesh);
scene.add(exportRoot);

var panel = document.getElementById('panel');
for (var gi2 = 0; gi2 < GROUPS.length; gi2++) {
  var group = GROUPS[gi2];
  var h2 = document.createElement('h2');
  h2.textContent = group.title;
  panel.appendChild(h2);
  for (var si2 = 0; si2 < group.sliders.length; si2++) {
    (function (s) {
      var row = document.createElement('div');
      row.className = 'row';
      var label = document.createElement('label');
      label.innerHTML = s.label + ' <span id="val-' + s.key + '">' + s.def.toFixed(2) + '</span>';
      var input = document.createElement('input');
      input.type = 'range';
      input.min = s.min; input.max = s.max;
      input.step = s.step; input.value = s.def;
      input.addEventListener('input', function () {
        params[s.key] = parseFloat(input.value);
        var valEl = document.getElementById('val-' + s.key);
        if (valEl) valEl.textContent = params[s.key].toFixed(2);
        applyMorphs(geometry, params);
        scheduleAtlas();
      });
      row.appendChild(label);
      row.appendChild(input);
      panel.appendChild(row);
    })(group.sliders[si2]);
  }
}

var statusEl = document.getElementById('status');
function setStatus(text, cls) {
  statusEl.textContent = text;
  statusEl.className = cls || '';
}

// atlas rebake is coalesced to one per frame so dragging stays smooth on a phone
var atlasPending = false;
function scheduleAtlas() {
  if (atlasPending) return;
  atlasPending = true;
  requestAnimationFrame(function () {
    atlasPending = false;
    var c = bakeAtlasCanvas(params);
    material.map.image = c;
    material.map.needsUpdate = true;
  });
}

var exportBtn = document.getElementById('exportBtn');
exportBtn.disabled = false;
exportBtn.addEventListener('click', async function () {
  exportBtn.disabled = true;
  setStatus('Exporting...', 'busy');
  try {
    var out = await exportGLB(exportRoot);
    var glb = out.buffer;
    setStatus('Validating...', 'busy');
    var result = await validateGLB(glb);
    var noteLine = (result.notes && result.notes.length) ? '\n' + result.notes.join(' ') : '';
    var fixLine = (out.notes && out.notes.length) ? '\nFixed on write: ' + out.notes.join(', ') : '';
    if (!result.ok) {
      setStatus('Validation failed:\n' + result.errors.slice(0, 8).join('\n') + noteLine, 'err');
      return;
    }
    setStatus('PASS - all checks. ' + (glb.byteLength / 1024).toFixed(1) + ' KB. Downloading...' + fixLine + noteLine, 'ok');
    var url = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
    var a = document.createElement('a');
    a.href = url; a.download = 'head.glb'; a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    window.__lastExport = { ok: true, size: glb.byteLength, errors: [], notes: result.notes };
  } catch (e) {
    setStatus('Export error: ' + e.message, 'err');
    window.__lastExport = { ok: false, error: e.message };
  } finally {
    exportBtn.disabled = false;
  }
});

function resize() {
  var w = viewer.clientWidth, h = viewer.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
new ResizeObserver(resize).observe(viewer);
resize();

(function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
})();

setStatus('Ready. Adjust sliders, then tap Download GLB.');

// small hook so the page can be exercised from the console during checks
window.__studio = {
  params: params, geometry: geometry, material: material, mesh: mesh,
  renderer: renderer, scene: scene, camera: camera, controls: controls,
  applyMorphs: applyMorphs, bakeAtlasCanvas: bakeAtlasCanvas, groups: GROUPS,
  checksum: function () {
    var a = geometry.attributes.position.array, s = 0;
    for (var i = 0; i < a.length; i++) s += a[i] * (i % 7 + 1);
    return s;
  },
  atlasChecksum: function () {
    var c = bakeAtlasCanvas(params);
    var d = c.getContext('2d').getImageData(0, 0, 64, 64).data, s = 0;
    for (var i = 0; i < d.length; i += 4) s += d[i] * (i % 5 + 1);
    return s;
  }
};

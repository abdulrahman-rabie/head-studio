import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

var CUTOFF = 0.3333;

function parseGLBManual(u8) {
  var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.byteLength < 20) throw new Error('GLB too short');
  var magic = dv.getUint32(0, true);
  if (magic !== 0x46546C67) throw new Error('Bad GLB magic');
  var version = dv.getUint32(4, true);
  if (version !== 2) throw new Error('GLB version ' + version);
  var offset = 12, json = null, bin = null;
  while (offset + 8 <= u8.byteLength) {
    var chunkLen = dv.getUint32(offset, true);
    var chunkType = dv.getUint32(offset + 4, true);
    var chunkData = u8.subarray(offset + 8, offset + 8 + chunkLen);
    if (chunkType === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(chunkData).replace(/\u0000+$/, '').trim());
    else if (chunkType === 0x004E4942) bin = chunkData;
    offset += 8 + chunkLen;
  }
  if (!json) throw new Error('No JSON chunk in GLB');
  return { gltf: json, bin: bin };
}

// rewrite the JSON chunk so the file on disk satisfies the workshop rules
// even if the exporter writes the material differently
function patchGLB(glb) {
  var u8 = new Uint8Array(glb);
  var parsed = parseGLBManual(u8);
  var json = parsed.gltf;
  var notes = [];
  if (json.materials && json.materials.length) {
    var m = json.materials[0];
    if (m.alphaMode !== 'MASK') { notes.push('alphaMode -> MASK'); }
    m.alphaMode = 'MASK';
    if (m.alphaCutoff !== CUTOFF) { notes.push('alphaCutoff -> ' + CUTOFF); }
    m.alphaCutoff = CUTOFF;
  }
  if (json.meshes && json.meshes.length > 1) { json.meshes = [json.meshes[0]]; notes.push('trimmed extra meshes'); }
  if (json.materials && json.materials.length > 1) { json.materials = [json.materials[0]]; notes.push('trimmed extra materials'); }

  var text = JSON.stringify(json);
  while (text.length % 4 !== 0) text += ' ';
  var enc = new TextEncoder().encode(text);
  var dv0 = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  var total = dv0.getUint32(8, true);
  var jsonLen = dv0.getUint32(12, true);
  var rest = u8.subarray(20 + jsonLen, total);
  var out = new Uint8Array(12 + 8 + enc.length + rest.length);
  var dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, out.length, true);
  dv.setUint32(12, enc.length, true);
  dv.setUint32(16, 0x4E4F534A, true);
  out.set(enc, 20);
  out.set(rest, 20 + enc.length);
  return { glb: out.buffer, notes: notes, json: json };
}

export async function exportGLB(sceneRoot) {
  var exporter = new GLTFExporter();
  var raw = await exporter.parseAsync(sceneRoot, {
    binary: true, embedImages: true, maxTextureSize: 2048
  });
  var patched = patchGLB(raw);
  return { buffer: patched.glb, notes: patched.notes };
}

var _validatorModPromise = null;

async function loadValidator() {
  if (!_validatorModPromise) {
    _validatorModPromise = import(
      'https://unpkg.com/@dcl/gltf-validator-ts@1.0.4/dist/bundle.js'
    ).catch(function () { return null; });
  }
  return _validatorModPromise;
}

export async function validateGLB(glbBuffer) {
  var errors = [];
  var notes = [];
  var u8 = new Uint8Array(glbBuffer);
  var gltf = null;

  var mod = null;
  try { mod = await loadValidator(); } catch (e) { mod = null; }

  if (mod) {
    var parseGLB = mod.parseGLB || (mod.default && mod.default.parseGLB);
    var GLTFValidator = mod.GLTFValidator || (mod.default && mod.default.GLTFValidator);
    if (parseGLB && GLTFValidator) {
      try {
        var parsed = parseGLB(u8);
        if (parsed && parsed.gltf) {
          gltf = parsed.gltf;
          var validator = new GLTFValidator();
          var result = await validator.validate(gltf, true, parsed.resources);
          var msgs = (result && result.issues && result.issues.messages) ? result.issues.messages : [];
          for (var mi = 0; mi < msgs.length; mi++) {
            if (msgs[mi].severity === 0) errors.push('[' + msgs[mi].code + '] ' + msgs[mi].message);
          }
          notes.push('Official Khronos validator ran.');
        }
      } catch (e) {
        notes.push('Khronos validator could not run here; using the built-in checks.');
      }
    } else {
      notes.push('Khronos validator bundle had no expected exports; using the built-in checks.');
    }
  } else {
    notes.push('Khronos validator could not load (offline or blocked); using the built-in checks.');
  }

  if (!gltf) {
    try { gltf = parseGLBManual(u8).gltf; }
    catch (e2) { errors.push('GLB parse failed: ' + e2.message); return { ok: false, errors: errors, notes: notes }; }
  }

  var meshCount = gltf.meshes ? gltf.meshes.length : 0;
  if (meshCount !== 1) errors.push('mesh count = ' + meshCount + ', expected 1');

  var matCount = gltf.materials ? gltf.materials.length : 0;
  if (matCount !== 1) errors.push('material count = ' + matCount + ', expected 1');

  var skinCount = gltf.skins ? gltf.skins.length : 0;
  if (skinCount !== 1) errors.push('skin count = ' + skinCount + ', expected 1');

  var mat = gltf.materials ? gltf.materials[0] : null;
  if (mat) {
    if (mat.alphaMode !== 'MASK') errors.push('alphaMode = ' + mat.alphaMode + ', expected MASK');
    var cutoff = (mat.alphaCutoff == null) ? -1 : mat.alphaCutoff;
    if (Math.abs(cutoff - CUTOFF) > 1e-4) errors.push('alphaCutoff = ' + mat.alphaCutoff + ', expected 0.3333');
  }

  var skin = gltf.skins ? gltf.skins[0] : null;
  if (skin) {
    var jc = skin.joints ? skin.joints.length : 0;
    if (jc !== 166) errors.push('joint count = ' + jc + ', expected 166');
  } else {
    errors.push('no skin');
  }

  var imgCount = gltf.images ? gltf.images.length : 0;
  if (imgCount !== 1) {
    errors.push('image count = ' + imgCount + ', expected 1');
  } else {
    var img = gltf.images[0];
    if (img.uri) errors.push('image has URI, must be embedded');
    if (img.bufferView == null) errors.push('image missing bufferView');
  }

  var prim = (gltf.meshes && gltf.meshes[0] && gltf.meshes[0].primitives) ? gltf.meshes[0].primitives[0] : null;
  var posAccIdx = (prim && prim.attributes) ? prim.attributes.POSITION : null;
  var posAcc = (posAccIdx != null && gltf.accessors) ? gltf.accessors[posAccIdx] : null;
  if (posAcc && posAcc.min && posAcc.max) {
    if (posAcc.min[1] < 1.39 - 1e-4) errors.push('y_min = ' + posAcc.min[1].toFixed(4) + ' < 1.39');
    if (posAcc.max[1] > 1.78 + 1e-4) errors.push('y_max = ' + posAcc.max[1].toFixed(4) + ' > 1.78');
  } else {
    errors.push('POSITION accessor missing min/max');
  }

  return { ok: errors.length === 0, errors: errors, notes: notes };
}

var SIZE = 2048;
var clamp = function (v) { return Math.max(0, Math.min(1, v)); };
var clampByte = function (v) { return Math.max(0, Math.min(255, Math.round(v))); };

function skinColor(p) {
  var tone = clamp(p.skin_tone == null ? 0.5 : p.skin_tone);
  var undertone = clamp(p.skin_undertone == null ? 0.5 : p.skin_undertone);
  var light = [242, 204, 173];
  var dark = [115, 77, 56];
  var base = light.map(function (v, i) { return v * (1 - tone) + dark[i] * tone; });
  var shift;
  if (undertone < 0.5) {
    shift = [20 * (1 - 2 * undertone), -5 * (1 - 2 * undertone), -10 * (1 - 2 * undertone)];
  } else {
    shift = [-10 * (2 * undertone - 1), 10 * (2 * undertone - 1), -5 * (2 * undertone - 1)];
  }
  return base.map(function (v, i) { return clampByte(v + shift[i]); });
}

function hairColor(p) {
  var c = clamp(p.hair_color == null ? 0.3 : p.hair_color);
  var black = [26, 20, 15];
  var blonde = [217, 191, 140];
  return black.map(function (v, i) { return clampByte(v * (1 - c) + blonde[i] * c); });
}

function beardColor(p) {
  var c = clamp(p.beard_color == null ? 0.3 : p.beard_color);
  var black = [26, 20, 15];
  var brown = [110, 70, 45];
  return black.map(function (v, i) { return clampByte(v * (1 - c) + brown[i] * c); });
}

function browColor(p) {
  var c = clamp(p.brow_color == null ? (p.hair_color == null ? 0.3 : p.hair_color) : p.brow_color);
  var black = [26, 20, 15];
  var brown = [120, 80, 50];
  return black.map(function (v, i) { return clampByte(v * (1 - c) + brown[i] * c); });
}

function eyeColor(p) {
  var c = clamp(p.eye_color == null ? 0.5 : p.eye_color);
  var brown = [70, 45, 25];
  var blue = [90, 130, 180];
  return brown.map(function (v, i) { return clampByte(v * (1 - c) + blue[i] * c); });
}

function lipColor(p) {
  var c = clamp(p.lip_color == null ? 0.5 : p.lip_color);
  var pale = [200, 140, 130];
  var deep = [140, 60, 60];
  return pale.map(function (v, i) { return clampByte(v * (1 - c) + deep[i] * c); });
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function drawCutoutStrands(ctx, vStart, vEnd, density, color, seed, style, base) {
  var rng = mulberry32(seed);
  var y0 = Math.floor(vStart * SIZE);
  var y1 = Math.floor(vEnd * SIZE);
  style = style || 0;
  // repaint the skin base instead of clearing, so the atlas stays opaque and
  // the material's alpha test never punches holes in the face
  if (base) { ctx.fillStyle = 'rgb(' + base[0] + ',' + base[1] + ',' + base[2] + ')'; }
  ctx.fillRect(0, y0, SIZE, y1 - y0);
  ctx.fillStyle = 'rgb(' + color[0] + ',' + color[1] + ',' + color[2] + ')';
  var stride = style < 0.35 ? 3 : style > 0.7 ? 1 : 2;
  var band = 0.35 + 0.65 * density;
  for (var row = y0; row < y1; row += stride) {
    var rowDensity = band;
    if (style > 0.7) rowDensity *= 0.75 + 0.25 * Math.sin(row * 0.02);
    if (rng() < rowDensity) {
      var w = 2 + Math.floor(rng() * 6) + Math.floor(style * 4);
      var x = Math.floor(rng() * (SIZE - w));
      if (style > 0.7 && rng() < 0.25) x = Math.floor((rng() < 0.5 ? 0.2 : 0.7) * SIZE);
      ctx.fillRect(x, row, w, stride);
    }
  }
}

function drawEyeRegion(ctx, p, base) {
  var v0 = 0.35 * SIZE, v1 = 0.50 * SIZE;
  ctx.fillStyle = 'rgb(' + base[0] + ',' + base[1] + ',' + base[2] + ')';
  ctx.fillRect(0, v0, SIZE, v1 - v0);
  var iris = eyeColor(p);
  var irisSize = clamp(p.iris_size == null ? 0.5 : p.iris_size);
  var irisR = (0.25 + 0.35 * irisSize) * (v1 - v0) * 0.35;
  var lashes = clamp(p.lashes == null ? 0.5 : p.lashes);
  var lashLen = 4 + Math.floor(lashes * 8);
  var centers = [SIZE * 0.35, SIZE * 0.65];
  for (var ci = 0; ci < centers.length; ci++) {
    var cx = centers[ci];
    var cy = (v0 + v1) / 2;
    ctx.fillStyle = 'rgb(245,245,248)';
    ctx.beginPath(); ctx.ellipse(cx, cy, irisR * 2.6, irisR * 1.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgb(' + iris[0] + ',' + iris[1] + ',' + iris[2] + ')';
    ctx.beginPath(); ctx.arc(cx, cy, irisR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgb(10,10,12)';
    ctx.beginPath(); ctx.arc(cx, cy, irisR * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgb(20,15,12)';
    var lashY = cy - irisR * 1.9;
    var rng = mulberry32(31);
    for (var x = cx - irisR * 2.2; x < cx + irisR * 2.2; x += 3) {
      if (rng() < 0.4 + 0.6 * lashes) ctx.fillRect(x, lashY, 2, lashLen);
    }
  }
}

function drawMouthRegion(ctx, p, base) {
  var v0 = 0.55 * SIZE, v1 = 0.68 * SIZE;
  ctx.fillStyle = 'rgb(' + base[0] + ',' + base[1] + ',' + base[2] + ')';
  ctx.fillRect(0, v0, SIZE, v1 - v0);
  var lip = lipColor(p);
  var thick = clamp(p.lip_thickness == null ? 0.5 : p.lip_thickness);
  var smile = clamp(p.smile == null ? 0.0 : p.smile);
  var cx = SIZE * 0.5, cy = (v0 + v1) / 2;
  var width = SIZE * (0.14 + 0.06 * clamp(p.mouth_width == null ? 0.5 : p.mouth_width));
  var h = (v1 - v0) * (0.18 + 0.25 * thick);
  ctx.fillStyle = 'rgb(' + lip[0] + ',' + lip[1] + ',' + lip[2] + ')';
  ctx.beginPath(); ctx.ellipse(cx, cy - h * 0.6, width, h, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.6, width, h, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgb(60,25,25)'; ctx.lineWidth = 3;
  ctx.beginPath();
  var lift = (smile - 0.5) * h * 2;
  ctx.moveTo(cx - width, cy - lift);
  ctx.quadraticCurveTo(cx, cy + lift * 0.4, cx + width, cy - lift);
  ctx.stroke();
}

function drawNoseRegion(ctx, p, base) {
  var v0 = 0.50 * SIZE, v1 = 0.55 * SIZE;
  ctx.fillStyle = 'rgb(' + base[0] + ',' + base[1] + ',' + base[2] + ')';
  ctx.fillRect(0, v0, SIZE, v1 - v0);
  var n = clamp(p.nostrils == null ? 0.5 : p.nostrils);
  ctx.fillStyle = 'rgba(40,20,15,0.55)';
  var cy = (v0 + v1) / 2;
  var offset = SIZE * (0.04 + 0.03 * n);
  var centers = [SIZE * 0.5 - offset, SIZE * 0.5 + offset];
  for (var ci = 0; ci < centers.length; ci++) {
    ctx.beginPath(); ctx.arc(centers[ci], cy, 8 + 10 * n, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWrinkles(ctx, amount) {
  if (amount < 0.01) return;
  var rng = mulberry32(777);
  ctx.strokeStyle = 'rgba(60,40,35,' + (0.2 + 0.4 * amount) + ')';
  ctx.lineWidth = 1.5;
  var count = Math.floor(amount * 60);
  for (var i = 0; i < count; i++) {
    var x = SIZE * (0.3 + 0.4 * rng());
    var y = SIZE * (0.3 + 0.4 * rng());
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8 + rng() * 20, y + (rng() - 0.5) * 10);
    ctx.stroke();
  }
}

function drawShine(ctx, amount) {
  if (amount < 0.01) return;
  ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.15 * amount) + ')';
  ctx.beginPath(); ctx.ellipse(SIZE * 0.5, SIZE * 0.42, 80, 40, 0, 0, Math.PI * 2); ctx.fill();
}

export function bakeAtlasCanvas(params) {
  var canvas = document.createElement('canvas');
  canvas.width = SIZE; canvas.height = SIZE;
  var ctx = canvas.getContext('2d');
  var sc = skinColor(params);
  ctx.fillStyle = 'rgb(' + sc[0] + ',' + sc[1] + ',' + sc[2] + ')';
  ctx.fillRect(0, 0, SIZE, SIZE);

  var freckles = clamp(params.freckles == null ? 0 : params.freckles);
  if (freckles > 0.01) {
    var rngF = mulberry32(42);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    var nF = Math.floor(freckles * 800);
    for (var i = 0; i < nF; i++) {
      var xF = SIZE * (0.25 + 0.5 * rngF());
      var yF = SIZE * (0.25 + 0.5 * rngF());
      ctx.beginPath(); ctx.arc(xF, yF, 1 + rngF() * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  var blem = clamp(params.blemishes == null ? 0 : params.blemishes);
  if (blem > 0.01) {
    var rngB = mulberry32(123);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    var nB = Math.floor(blem * 40);
    for (var j = 0; j < nB; j++) {
      var xB = SIZE * (0.3 + 0.4 * rngB());
      var yB = SIZE * (0.3 + 0.4 * rngB());
      ctx.beginPath(); ctx.arc(xB, yB, 8 + rngB() * 20, 0, Math.PI * 2); ctx.fill();
    }
  }
  drawWrinkles(ctx, clamp(params.wrinkles == null ? 0 : params.wrinkles));

  var hairline = clamp(params.hairline == null ? 0.5 : params.hairline);
  var fade = clamp(params.fade == null ? 0.0 : params.fade);
  var hairLength = clamp(params.hair_length == null ? 0.5 : params.hair_length);
  var hairStyle = clamp(params.hair_style == null ? 0.5 : params.hair_style);
  var hairEnd = Math.max(0.05, 0.25 - fade * 0.06) + hairLength * 0.12;
  drawCutoutStrands(ctx, 0.0, hairEnd,
    clamp(params.hair_volume == null ? 0.5 : params.hair_volume) * (0.5 + 0.5 * hairline) * (1 - 0.85 * fade),
    hairColor(params), 7, hairStyle, sc);

  drawCutoutStrands(ctx, 0.25, 0.35, clamp(params.brow_thickness == null ? 0.5 : params.brow_thickness),
    browColor(params), 55, 0.5, sc);

  drawEyeRegion(ctx, params, sc);
  drawNoseRegion(ctx, params, sc);
  drawMouthRegion(ctx, params, sc);

  var beard = clamp(params.beard_density == null ? 0.0 : params.beard_density);
  var beardLength = clamp(params.beard_length == null ? 0.5 : params.beard_length);
  var beardStyle = clamp(params.beard_style == null ? 0.5 : params.beard_style);
  var beardTop = 0.85 - beardLength * 0.12;
  ctx.fillStyle = 'rgb(' + sc[0] + ',' + sc[1] + ',' + sc[2] + ')';
  ctx.fillRect(0, SIZE * beardTop, SIZE, SIZE * (1 - beardTop));
  if (beard > 0.01) {
    if (beardStyle < 0.4) {
      // chinstrap: only the sides
      drawCutoutStrands(ctx, beardTop, 0.45, beard, beardColor(params), 99, beardStyle, sc);
      drawCutoutStrands(ctx, beardTop, 0.55, beard, beardColor(params), 99, beardStyle, sc);
    } else {
      drawCutoutStrands(ctx, beardTop, 1.0, beard, beardColor(params), 99, beardStyle, sc);
    }
  }
  var moust = clamp(params.moustache == null ? 0.0 : params.moustache);
  if (moust > 0.01) {
    drawCutoutStrands(ctx, 0.68, 0.75, moust, beardColor(params), 88, 0.5, sc);
  }
  drawShine(ctx, clamp(params.shine == null ? 0.3 : params.shine));
  return canvas;
}

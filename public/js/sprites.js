// Pre-rendered Offscreen 2D Illustrated Landmark & Prop Sprite Atlas
// Every landmark is drawn once at startup as a crisp transparent PNG-like canvas sprite,
// keeping runtime rendering at a single fast drawImage() call per visible object.

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function buildCharminar() {
  const { c, ctx } = makeCanvas(280, 300);
  const cx = 140, baseY = 210;

  // Ground drop shadow
  ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + 16, baseY + 14, 105, 58, 0, 0, Math.PI * 2);
  ctx.fill();

  // Square sandstone stepped plinth (matches non-climbable hitbox)
  ctx.fillStyle = '#cbb089';
  ctx.strokeStyle = '#3a2b1d';
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 96, baseY - 56, 192, 118, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#dec5a0';
  roundRect(ctx, cx - 84, baseY - 46, 168, 98, 6);
  ctx.fill();
  ctx.stroke();

  // Main Charminar 2.5D sandstone body rising cleanly from plinth
  const bx = cx - 64, by = baseY - 122, bw = 128, bh = 120;
  ctx.fillStyle = '#e7cfab';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeRect(bx, by, bw, bh);

  // Top parapet + carved double gallery arches
  ctx.fillStyle = '#d6b68a';
  ctx.fillRect(bx - 4, by - 10, bw + 8, 16);
  ctx.strokeRect(bx - 4, by - 10, bw + 8, 16);

  // Small decorative arches across upper facade
  ctx.fillStyle = '#6c4d32';
  for (let i = 0; i < 5; i++) {
    const ax = bx + 16 + i * 21;
    ctx.beginPath();
    ctx.arc(ax + 6, by + 24, 6, Math.PI, 0);
    ctx.lineTo(ax + 12, by + 38);
    ctx.lineTo(ax, by + 38);
    ctx.closePath();
    ctx.fill();
  }

  // Iconic Clock medallion above main arch
  ctx.fillStyle = '#fff8eb';
  ctx.strokeStyle = '#4a3420';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, by + 50, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, by + 50);
  ctx.lineTo(cx, by + 44);
  ctx.moveTo(cx, by + 50);
  ctx.lineTo(cx + 4, by + 50);
  ctx.stroke();

  // Grand pointed central Charminar Arch
  ctx.fillStyle = '#5a3d27';
  ctx.strokeStyle = '#3a2b1d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 28, by + bh);
  ctx.lineTo(cx - 28, by + 84);
  ctx.quadraticCurveTo(cx - 26, by + 62, cx, by + 56);
  ctx.quadraticCurveTo(cx + 26, by + 62, cx + 28, by + 84);
  ctx.lineTo(cx + 28, by + bh);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner warm archway glow
  ctx.fillStyle = '#8b6343';
  ctx.beginPath();
  ctx.moveTo(cx - 18, by + bh);
  ctx.lineTo(cx - 18, by + 88);
  ctx.quadraticCurveTo(cx, by + 68, cx + 18, by + 88);
  ctx.lineTo(cx + 18, by + bh);
  ctx.closePath();
  ctx.fill();

  // Helper to draw each of the 4 iconic minarets
  function drawMinaret(mx, my, height, scale) {
    const w = 22 * scale;
    // Shaft
    ctx.fillStyle = '#ecd8b8';
    ctx.strokeStyle = '#3a2b1d';
    ctx.lineWidth = 2.4;
    ctx.fillRect(mx - w / 2, my - height, w, height);
    ctx.strokeRect(mx - w / 2, my - height, w, height);

    // Fluted vertical lines
    ctx.strokeStyle = 'rgba(90, 62, 36, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(mx - w * 0.2, my - height);
    ctx.lineTo(mx - w * 0.2, my);
    ctx.moveTo(mx + w * 0.2, my - height);
    ctx.lineTo(mx + w * 0.2, my);
    ctx.stroke();

    // 2 Balconies along minaret
    ctx.fillStyle = '#cfa97a';
    ctx.strokeStyle = '#3a2b1d';
    ctx.lineWidth = 2;
    [0.38, 0.72].forEach(frac => {
      const y = my - height * frac;
      roundRect(ctx, mx - w * 0.78, y - 4, w * 1.56, 8, 3);
      ctx.fill();
      ctx.stroke();
    });

    // Bulbous lotus dome + spire finial
    const dy = my - height;
    ctx.fillStyle = '#f5e6cc';
    ctx.beginPath();
    ctx.arc(mx, dy - 6 * scale, 11 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(mx, dy - 26 * scale);
    ctx.lineTo(mx - 4 * scale, dy - 14 * scale);
    ctx.lineTo(mx + 4 * scale, dy - 14 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Back two minarets (slightly higher)
  drawMinaret(cx - 46, by + 8, 62, 0.85);
  drawMinaret(cx + 46, by + 8, 62, 0.85);
  // Front two minarets (tall & foreground)
  drawMinaret(cx - 64, by + bh, 146, 1.0);
  drawMinaret(cx + 64, by + bh, 146, 1.0);

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildBuddha() {
  const { c, ctx } = makeCanvas(220, 270);
  const cx = 110, baseY = 195;

  // Cast shadow onto Buddha Island
  ctx.fillStyle = 'rgba(20, 25, 30, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - 22, baseY - 8, 52, 26, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Stepped lotus pedestal (circular base)
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 2.6;
  [
    { rx: 58, ry: 32, y: baseY + 6, fill: '#b8b2a6' },
    { rx: 46, ry: 25, y: baseY - 6, fill: '#d6d0c4' },
    { rx: 34, ry: 18, y: baseY - 16, fill: '#ebe6dc' }
  ].forEach(s => {
    ctx.fillStyle = s.fill;
    ctx.beginPath();
    ctx.ellipse(cx, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Standing Monolithic White Granite Buddha Statue
  ctx.fillStyle = '#f3f1eb';
  ctx.strokeStyle = '#3b3e42';
  ctx.lineWidth = 2.6;

  // Flowing robe body
  ctx.beginPath();
  ctx.moveTo(cx - 20, baseY - 18);
  ctx.lineTo(cx - 24, baseY - 88);
  ctx.quadraticCurveTo(cx - 26, baseY - 114, cx - 12, baseY - 118);
  ctx.lineTo(cx + 14, baseY - 118);
  ctx.quadraticCurveTo(cx + 28, baseY - 112, cx + 24, baseY - 82);
  ctx.lineTo(cx + 20, baseY - 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Raised Abhaya hand (left side of statue)
  ctx.beginPath();
  ctx.moveTo(cx - 23, baseY - 102);
  ctx.lineTo(cx - 38, baseY - 112);
  ctx.lineTo(cx - 38, baseY - 134);
  ctx.arc(cx - 33, baseY - 134, 5, Math.PI, 0);
  ctx.lineTo(cx - 28, baseY - 116);
  ctx.lineTo(cx - 20, baseY - 108);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Robe folds
  ctx.strokeStyle = 'rgba(80, 88, 96, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 14, baseY - 106);
  ctx.quadraticCurveTo(cx, baseY - 86, cx + 16, baseY - 96);
  ctx.moveTo(cx - 15, baseY - 82);
  ctx.quadraticCurveTo(cx, baseY - 62, cx + 16, baseY - 72);
  ctx.moveTo(cx - 14, baseY - 56);
  ctx.quadraticCurveTo(cx, baseY - 38, cx + 14, baseY - 46);
  ctx.stroke();

  // Serene head + ushnisha crown + halo glow
  ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, baseY - 136, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8f6f0';
  ctx.strokeStyle = '#3b3e42';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 134, 13, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair & crown
  ctx.fillStyle = '#d1d5db';
  ctx.beginPath();
  ctx.arc(cx, baseY - 144, 11, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, baseY - 153, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildCyberTowers() {
  const { c, ctx } = makeCanvas(280, 260);
  const cx = 140, baseY = 175;

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + 14, baseY + 12, 108, 60, 0, 0, Math.PI * 2);
  ctx.fill();

  // Circular tech plaza base
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, 102, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Iconic Cyber Towers curved blue-glass cylindrical tower
  const r = 74, topY = baseY - 96;
  const grad = ctx.createLinearGradient(cx - r, topY, cx + r, topY);
  grad.addColorStop(0, '#1e4e79');
  grad.addColorStop(0.35, '#38bdf8');
  grad.addColorStop(0.6, '#0284c7');
  grad.addColorStop(1, '#1e3a5f');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - r, topY);
  ctx.lineTo(cx - r, baseY - 6);
  ctx.ellipse(cx, baseY - 6, r, 40, 0, Math.PI, 0, true);
  ctx.lineTo(cx + r, topY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glass horizontal floors & vertical ribs
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i <= 5; i++) {
    const yy = topY + i * 16;
    ctx.beginPath();
    ctx.ellipse(cx, yy, r, 36, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
  }
  for (let a = -60; a <= 60; a += 24) {
    ctx.beginPath();
    ctx.moveTo(cx + a, topY + 28);
    ctx.lineTo(cx + a, baseY + 26);
    ctx.stroke();
  }

  // Roof deck with quadrant cross
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, topY, r, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.ellipse(cx, topY, r * 0.72, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, topY);
  ctx.lineTo(cx + r * 0.72, topY);
  ctx.moveTo(cx, topY - 26);
  ctx.lineTo(cx, topY + 26);
  ctx.stroke();

  // Sign badge
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, cx - 50, baseY + 12, 100, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CYBER TOWERS', cx, baseY + 25);

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildIkea() {
  const { c, ctx } = makeCanvas(210, 170);
  const cx = 105, baseY = 122;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.fillRect(cx - 82, baseY - 26, 176, 62);

  // Blue IKEA box
  ctx.fillStyle = '#0058a3';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.fillRect(cx - 86, baseY - 72, 172, 102);
  ctx.strokeRect(cx - 86, baseY - 72, 172, 102);

  // Roof deck
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(cx - 86, baseY - 72, 172, 46);
  ctx.strokeRect(cx - 86, baseY - 72, 172, 46);

  // Iconic Yellow IKEA oval sign
  ctx.fillStyle = '#ffdb00';
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 6, 46, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0058a3';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IKEA', cx, baseY);

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildGolconda() {
  const { c, ctx } = makeCanvas(300, 260);
  const cx = 150, baseY = 185;

  // Rocky hill mound base
  ctx.fillStyle = 'rgba(25, 20, 15, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx + 12, baseY + 14, 126, 68, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#a8896c';
  ctx.strokeStyle = '#3b2c1f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, 120, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Outer sandstone fortress walls + crenellated bastions
  ctx.fillStyle = '#c8a57e';
  roundRect(ctx, cx - 96, baseY - 68, 192, 92, 12);
  ctx.fill();
  ctx.stroke();

  // Arched fort entrance
  ctx.fillStyle = '#4a3525';
  ctx.beginPath();
  ctx.arc(cx, baseY + 24, 18, Math.PI, 0);
  ctx.fill();
  ctx.stroke();

  // 4 Corner round bastions
  [[-92, -62], [92, -62], [-92, 20], [92, 20]].forEach(([dx, dy]) => {
    ctx.fillStyle = '#d8b791';
    ctx.beginPath();
    ctx.arc(cx + dx, baseY + dy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9c7853';
    ctx.beginPath();
    ctx.arc(cx + dx, baseY + dy, 9, 0, Math.PI * 2);
    ctx.fill();
  });

  // Upper Bala Hissar hilltop pavilion & dome
  ctx.fillStyle = '#e2c5a1';
  ctx.fillRect(cx - 52, baseY - 118, 104, 62);
  ctx.strokeRect(cx - 52, baseY - 118, 104, 62);

  // Battlements on top
  ctx.fillStyle = '#c8a57e';
  for (let x = cx - 48; x <= cx + 38; x += 16) {
    ctx.fillRect(x, baseY - 126, 10, 10);
    ctx.strokeRect(x, baseY - 126, 10, 10);
  }

  // Central dome + flag
  ctx.fillStyle = '#f2dec2';
  ctx.beginPath();
  ctx.arc(cx, baseY - 126, 22, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Saffron flag on Golconda summit
  ctx.strokeStyle = '#3b2c1f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 148);
  ctx.lineTo(cx, baseY - 172);
  ctx.stroke();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 172);
  ctx.lineTo(cx + 22, baseY - 165);
  ctx.lineTo(cx, baseY - 158);
  ctx.closePath();
  ctx.fill();

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildClockTower() {
  const { c, ctx } = makeCanvas(180, 240);
  const cx = 90, baseY = 185;

  ctx.fillStyle = 'rgba(20, 18, 15, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx + 10, baseY + 8, 52, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e7d5b5';
  ctx.strokeStyle = '#3d2e1e';
  ctx.lineWidth = 2.8;
  // Base plinth
  roundRect(ctx, cx - 46, baseY - 26, 92, 52, 8);
  ctx.fill();
  ctx.stroke();

  // Tall heritage tower shaft
  ctx.fillStyle = '#f3e5cc';
  ctx.fillRect(cx - 28, baseY - 126, 56, 118);
  ctx.strokeRect(cx - 28, baseY - 126, 56, 118);

  // Clock dial
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, baseY - 96, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 96);
  ctx.lineTo(cx, baseY - 107);
  ctx.moveTo(cx, baseY - 96);
  ctx.lineTo(cx + 8, baseY - 92);
  ctx.stroke();

  // Red/gold dome cupola
  ctx.fillStyle = '#b45309';
  ctx.strokeStyle = '#3d2e1e';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, baseY - 128, 22, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, baseY - 150);
  ctx.lineTo(cx, baseY - 168);
  ctx.stroke();

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildUppalStadium() {
  const { c, ctx } = makeCanvas(340, 280);
  const cx = 170, cy = 148;

  // Outer stadium bowl
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx + 10, cy + 12, 146, 108, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 142, 102, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Orange SRH / Hyderabad stadium seating tiers!
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 122, 84, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cricket outfield turf
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 94, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 30-yard circle + pitch strip
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 56, 38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#d6b68a';
  ctx.fillRect(cx - 22, cy - 6, 44, 12);
  ctx.strokeStyle = '#7c5c38';
  ctx.strokeRect(cx - 22, cy - 6, 44, 12);

  // 4 Floodlight towers
  [[-118, -76], [118, -76], [-118, 76], [118, 76]].forEach(([dx, dy]) => {
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  return { canvas: c, anchorX: cx, anchorY: cy };
}

function buildDurgamBridgePylon() {
  const { c, ctx } = makeCanvas(280, 220);
  const cx = 140, baseY = 145;

  // Glowing golden-cyan harp cables
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  for (let i = 1; i <= 7; i++) {
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 122 + i * 7);
    ctx.lineTo(cx - 22 - i * 15, baseY + 12);
    ctx.moveTo(cx, baseY - 122 + i * 7);
    ctx.lineTo(cx + 22 + i * 15, baseY + 12);
    ctx.stroke();
  }

  // Iconic white A-frame pylon tower
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 24, baseY + 18);
  ctx.lineTo(cx - 8, baseY - 126);
  ctx.lineTo(cx + 8, baseY - 126);
  ctx.lineTo(cx + 24, baseY + 18);
  ctx.lineTo(cx + 12, baseY + 18);
  ctx.lineTo(cx, baseY - 72);
  ctx.lineTo(cx - 12, baseY + 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden crown glow
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(cx, baseY - 126, 6, 0, Math.PI * 2);
  ctx.fill();

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildPalaceOrMuseum(type) {
  const { c, ctx } = makeCanvas(260, 200);
  const cx = 130, baseY = 145;
  const isPalace = type === 'falaknuma';
  const mainCol = isPalace ? '#fef3c7' : '#f1f5f9';
  const roofCol = isPalace ? '#b45309' : '#0f766e';

  ctx.fillStyle = 'rgba(15, 20, 25, 0.25)';
  ctx.fillRect(cx - 108, baseY - 22, 224, 62);

  ctx.fillStyle = mainCol;
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 2.8;
  // Twin wings
  ctx.fillRect(cx - 110, baseY - 62, 220, 88);
  ctx.strokeRect(cx - 110, baseY - 62, 220, 88);

  // Roof band
  ctx.fillStyle = roofCol;
  ctx.fillRect(cx - 110, baseY - 62, 220, 34);
  ctx.strokeRect(cx - 110, baseY - 62, 220, 34);

  // Central dome + colonnade arches
  ctx.fillStyle = mainCol;
  ctx.beginPath();
  ctx.arc(cx, baseY - 62, 28, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#44403c';
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(cx + i * 26, baseY + 26, 8, Math.PI, 0);
    ctx.fill();
  }

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildAirportTower(label) {
  const { c, ctx } = makeCanvas(240, 210);
  const cx = 120, baseY = 152;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.fillRect(cx - 90, baseY - 30, 190, 74);

  // Hangar building
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.8;
  roundRect(ctx, cx - 94, baseY - 56, 134, 88, 10);
  ctx.fill();
  ctx.stroke();

  // Hangar ribs
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (let x = cx - 76; x <= cx + 22; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, baseY - 54);
    ctx.lineTo(x, baseY + 30);
    ctx.stroke();
  }

  // ATC Control Tower on right
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.6;
  ctx.fillRect(cx + 50, baseY - 102, 26, 128);
  ctx.strokeRect(cx + 50, baseY - 102, 26, 128);

  // Angled green glass ATC cab
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(cx + 38, baseY - 118);
  ctx.lineTo(cx + 88, baseY - 118);
  ctx.lineTo(cx + 80, baseY - 96);
  ctx.lineTo(cx + 46, baseY - 96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  roundRect(ctx, cx - 80, baseY - 18, 104, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx - 28, baseY - 4);

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildTHub() {
  const { c, ctx } = makeCanvas(240, 200);
  const cx = 120, baseY = 142;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx + 10, baseY + 12, 95, 50, 0, 0, Math.PI * 2);
  ctx.fill();

  // Futuristic stepped geometric white & cyan T-Hub
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.8;
  ctx.fillStyle = '#f8fafc';
  roundRect(ctx, cx - 90, baseY - 76, 180, 108, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0284c7';
  roundRect(ctx, cx - 72, baseY - 58, 144, 62, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f97316';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('T-HUB', cx, baseY - 20);

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildRamojiGate() {
  const { c, ctx } = makeCanvas(250, 220);
  const cx = 125, baseY = 165;

  ctx.fillStyle = 'rgba(20, 15, 10, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx + 10, baseY + 10, 96, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 3;
  // Twin ornate gate pillars
  ctx.fillRect(cx - 88, baseY - 110, 38, 126);
  ctx.strokeRect(cx - 88, baseY - 110, 38, 126);
  ctx.fillRect(cx + 50, baseY - 110, 38, 126);
  ctx.strokeRect(cx + 50, baseY - 110, 38, 126);

  // Grand overhead banner arch
  roundRect(ctx, cx - 96, baseY - 122, 192, 42, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#7c2d12';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RAMOJI FILM CITY', cx, baseY - 96);

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildMetroStation() {
  const { c, ctx } = makeCanvas(260, 140);
  const cx = 130, cy = 70;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.fillRect(cx - 108, cy - 34, 224, 78);

  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.8;
  roundRect(ctx, cx - 112, cy - 42, 224, 84, 16);
  ctx.fill();
  ctx.stroke();

  // Blue Hyderabad Metro roof stripes
  ctx.fillStyle = '#0284c7';
  roundRect(ctx, cx - 96, cy - 28, 192, 56, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HYD METRO', cx, cy + 6);

  return { canvas: c, anchorX: cx, anchorY: cy };
}

function buildGenericBuilding(fill, accent, label) {
  const { c, ctx } = makeCanvas(180, 150);
  const cx = 90, cy = 80;
  ctx.fillStyle = 'rgba(15, 20, 25, 0.22)';
  ctx.fillRect(cx - 64, cy - 38, 138, 92);

  ctx.fillStyle = fill;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.6;
  roundRect(ctx, cx - 68, cy - 46, 136, 92, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.fillRect(cx - 56, cy - 34, 112, 68);
  ctx.strokeRect(cx - 56, cy - 34, 112, 68);

  if (label) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    roundRect(ctx, cx - 44, cy - 10, 88, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 4);
  }
  return { canvas: c, anchorX: cx, anchorY: cy };
}

function buildBazaarStall(awningColor, eng, tel) {
  const { c, ctx } = makeCanvas(130, 96);
  const cx = 65, cy = 48;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(cx - 46, cy - 24, 98, 56);

  ctx.fillStyle = awningColor;
  ctx.strokeStyle = '#291d14';
  ctx.lineWidth = 2.6;
  roundRect(ctx, cx - 50, cy - 28, 100, 56, 6);
  ctx.fill();
  ctx.stroke();

  // Awning stripes
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = cx - 44; x < cx + 44; x += 20) {
    ctx.fillRect(x, cy - 26, 10, 52);
  }

  // Bilingual sign board
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 42, cy - 13, 84, 26, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#451a03';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${eng}`, cx, cy - 1);
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.fillStyle = '#b45309';
  ctx.fillText(tel, cx, cy + 10);

  return { canvas: c, anchorX: cx, anchorY: cy };
}

// Mockup-Grade Indian Auto-Rickshaw (faces RIGHT along +X)
function buildAuto(damaged = false) {
  const { c, ctx } = makeCanvas(104, 70);
  const cx = 52, cy = 35;

  // Soft contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  roundRect(ctx, cx - 34, cy - 19, 72, 44, 15);
  ctx.fill();

  // Green lower chassis skirt with tapered rounded nose
  ctx.fillStyle = damaged ? '#3f4f3c' : '#15803d';
  ctx.strokeStyle = '#1e242c';
  ctx.lineWidth = 2.8;
  roundRect(ctx, cx - 36, cy - 21, 72, 42, 14);
  ctx.fill();
  ctx.stroke();

  // Shaded bright yellow curved canopy roof
  const gRoof = ctx.createLinearGradient(cx - 32, cy - 18, cx + 18, cy + 18);
  gRoof.addColorStop(0, damaged ? '#b45309' : '#fde047');
  gRoof.addColorStop(1, damaged ? '#78350f' : '#eab308');
  ctx.fillStyle = gRoof;
  roundRect(ctx, cx - 32, cy - 17, 48, 34, 10);
  ctx.fill();
  ctx.stroke();

  // Subtle roof rib crease
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy - 15); ctx.lineTo(cx - 12, cy + 15);
  ctx.stroke();

  // Curved dark-tinted windshield glass with specular highlight
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#1e242c';
  ctx.lineWidth = 2.2;
  roundRect(ctx, cx + 15, cy - 14, 12, 28, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
  roundRect(ctx, cx + 17, cy - 11, 4, 22, 2);
  ctx.fill();

  // Front yellow fender & crisp headlight
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(cx + 33, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return { canvas: c, anchorX: cx, anchorY: cy };
}

// Mockup-Grade Red-and-White TSRTC City Bus (faces RIGHT along +X)
function buildBus() {
  const { c, ctx } = makeCanvas(186, 92);
  const cx = 93, cy = 46;

  // Soft cast shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
  roundRect(ctx, cx - 78, cy - 25, 160, 60, 11);
  ctx.fill();

  // Crisp crimson TSRTC lower body frame
  ctx.fillStyle = '#c83232';
  ctx.strokeStyle = '#1e242c';
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 80, cy - 30, 160, 60, 10);
  ctx.fill();
  ctx.stroke();

  // Clean shaded white-cream roof deck
  const gRoof = ctx.createLinearGradient(cx - 72, cy - 24, cx + 72, cy + 24);
  gRoof.addColorStop(0, '#f8fafc');
  gRoof.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = gRoof;
  roundRect(ctx, cx - 72, cy - 23, 138, 46, 6);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Two clean white roof AC / escape hatches (exact mockup detail!)
  [cx - 38, cx + 14].forEach(hx => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.8;
    roundRect(ctx, hx - 16, cy - 12, 32, 24, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(hx - 10, cy - 7, 20, 14);
  });

  // Dark tinted curved front windshield
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#1e242c';
  ctx.lineWidth = 2.4;
  roundRect(ctx, cx + 64, cy - 22, 11, 44, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.fillRect(cx + 66, cy - 18, 4, 36);

  return { canvas: c, anchorX: cx, anchorY: cy };
}

// Lush rounded Gulmohar blossom tree (matches Option C lakeside park art!)
function buildGulmohar() {
  const { c, ctx } = makeCanvas(128, 128);
  const cx = 64, cy = 64;

  // Soft cast shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.arc(cx + 7, cy + 8, 46, 0, Math.PI * 2);
  ctx.fill();

  // Layered scalloped leafy canopy (organic rounded lobes instead of sharp star!)
  const lobes = [
    [-22, -14, 24], [18, -20, 23], [26, 8, 22], [6, 25, 23],
    [-20, 18, 22], [-28, 2, 20], [0, -24, 21], [0, 0, 30]
  ];
  ctx.fillStyle = '#2d6a30';
  ctx.strokeStyle = '#183a1a';
  ctx.lineWidth = 4.5;
  lobes.forEach(([dx, dy, r]) => {
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.stroke();
  });
  lobes.forEach(([dx, dy, r]) => {
    ctx.fillStyle = '#3c7e38';
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
  });

  // Rich bright flame-orange / red Gulmohar flower clusters
  const blossoms = [
    [-20, -18, 13], [16, -22, 14], [24, 6, 13], [-24, 10, 13],
    [2, -26, 11], [-6, 22, 13], [14, 20, 11], [6, -2, 12], [-10, -4, 10]
  ];
  blossoms.forEach(([dx, dy, r]) => {
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(cx + dx - 2, cy + dy - 2, r * 0.68, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fdba74';
    ctx.beginPath(); ctx.arc(cx + dx - 3.5, cy + dy - 3.5, r * 0.3, 0, Math.PI * 2); ctx.fill();
  });

  return { canvas: c, anchorX: cx, anchorY: cy };
}

// Lush dark-green scalloped shade tree/bush for lakeside promenades & parks
function buildLushBush() {
  const { c, ctx } = makeCanvas(116, 116);
  const cx = 58, cy = 58;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath(); ctx.arc(cx + 6, cy + 7, 41, 0, Math.PI * 2); ctx.fill();

  const lobes = [
    [-18, -16, 22], [18, -14, 21], [22, 12, 20], [-2, 22, 21], [-22, 12, 20], [0, 0, 28]
  ];
  ctx.strokeStyle = '#1a3a18';
  ctx.lineWidth = 4.5;
  lobes.forEach(([dx, dy, r]) => {
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.stroke();
  });
  lobes.forEach(([dx, dy, r]) => {
    ctx.fillStyle = '#3f762b';
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
  });
  // Sunlit crown highlights
  [[-10, -10, 15], [10, -8, 13], [4, 8, 12], [-8, 10, 11]].forEach(([dx, dy, r]) => {
    ctx.fillStyle = '#58943c';
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
  });

  return { canvas: c, anchorX: cx, anchorY: cy };
}

// Top-down lakeside wooden park bench
function buildParkBench() {
  const { c, ctx } = makeCanvas(58, 28);
  const cx = 29, cy = 14;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  roundRect(ctx, cx - 22, cy - 6, 48, 16, 3);
  ctx.fill();

  ctx.fillStyle = '#c29b6c';
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 2.2;
  roundRect(ctx, cx - 24, cy - 8, 48, 16, 3);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#785a3a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 22, cy - 2); ctx.lineTo(cx + 22, cy - 2);
  ctx.moveTo(cx - 22, cy + 3); ctx.lineTo(cx + 22, cy + 3);
  ctx.stroke();

  // Iron armrests
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - 23, cy - 8, 5, 16);
  ctx.fillRect(cx + 18, cy - 8, 5, 16);
  return { canvas: c, anchorX: cx, anchorY: cy };
}

function buildBoulder() {
  const { c, ctx } = makeCanvas(90, 90);
  const cx = 45, cy = 45;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx + 5, cy + 6, 33, 28, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Pink-grey Deccan granite faceted polygon
  ctx.fillStyle = '#9ca3af';
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  const pts = [
    [-30, -8], [-18, -28], [10, -30], [32, -12],
    [28, 18], [6, 30], [-22, 24]
  ];
  pts.forEach(([dx, dy], i) => (i ? ctx.lineTo(cx + dx, cy + dy) : ctx.moveTo(cx + dx, cy + dy)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm Deccan pink highlight facet
  ctx.fillStyle = '#c4b5a5';
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy - 22);
  ctx.lineTo(cx + 8, cy - 24);
  ctx.lineTo(cx + 16, cy - 4);
  ctx.lineTo(cx - 10, cy + 2);
  ctx.closePath();
  ctx.fill();

  return { canvas: c, anchorX: cx, anchorY: cy };
}

function buildCrate(gold = false) {
  const { c, ctx } = makeCanvas(64, 64);
  const cx = 32, cy = 32;
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.fillRect(cx - 21, cy - 19, 46, 46);

  ctx.fillStyle = gold ? '#f59e0b' : '#a46c43';
  ctx.strokeStyle = gold ? '#78350f' : '#3b2314';
  ctx.lineWidth = 2.8;
  roundRect(ctx, cx - 23, cy - 23, 46, 46, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = gold ? '#fcd34d' : '#c08552';
  ctx.fillRect(cx - 17, cy - 17, 34, 34);
  ctx.strokeRect(cx - 17, cy - 17, 34, 34);

  // Diagonal timber brace
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy - 17);
  ctx.lineTo(cx + 17, cy + 17);
  ctx.moveTo(cx + 17, cy - 17);
  ctx.lineTo(cx - 17, cy + 17);
  ctx.stroke();

  return { canvas: c, anchorX: cx, anchorY: cy };
}

function buildItemIcon(kind) {
  const { c, ctx } = makeCanvas(44, 44);
  const cx = 22, cy = 22;
  if (kind === 'biryani') {
    // Copper Dum Biryani handi + red cloth knot
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Red cloth lid
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Golden saffron rice steam
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(cx, cy - 5, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'chai') {
    // Steaming Irani Chai cup & saucer
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 9, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, cx - 8, cy - 6, 16, 15, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    ctx.fillRect(cx - 6, cy - 3, 12, 6);
  } else {
    // Golden Osmania Biscuit
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    [[-4, -3], [4, -3], [0, 3], [-4, 4], [4, 4]].forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  return { canvas: c, anchorX: cx, anchorY: cy };
}

// ---- NEW INDIAN CITY LANDMARKS & PROPS ----

function buildVidhanaSoudha() {
  const { c, ctx } = makeCanvas(300, 240);
  const cx = 150, baseY = 178;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
  ctx.fillRect(cx - 122, baseY - 22, 254, 62);

  // Grand granite facade
  ctx.fillStyle = '#e5e7eb';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.8;
  roundRect(ctx, cx - 124, baseY - 68, 248, 98, 8);
  ctx.fill(); ctx.stroke();

  // Grand steps + columned portico
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(cx - 54, baseY + 6, 108, 24);
  ctx.strokeRect(cx - 54, baseY + 6, 108, 24);

  // Columns
  ctx.fillStyle = '#f8fafc';
  for (let x = cx - 108; x <= cx + 96; x += 24) {
    ctx.fillRect(x, baseY - 46, 10, 52);
    ctx.strokeRect(x, baseY - 46, 10, 52);
  }

  // Iconic Central Neo-Dravidian Granite Dome + Ashoka Emblem finial
  ctx.fillStyle = '#d1d5db';
  ctx.beginPath(); ctx.arc(cx, baseY - 72, 34, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.arc(cx, baseY - 110, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // 4 Smaller Side Domes
  [-92, -48, 48, 92].forEach(dx => {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.arc(cx + dx, baseY - 68, 14, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildLalbaghGlassHouse() {
  const { c, ctx } = makeCanvas(260, 210);
  const cx = 130, baseY = 148;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath(); ctx.ellipse(cx + 8, baseY + 12, 104, 48, 0, 0, Math.PI * 2); ctx.fill();

  // Crystal Palace glass & iron arches
  ctx.fillStyle = '#e0f2fe';
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 2.6;
  roundRect(ctx, cx - 98, baseY - 52, 196, 82, 14);
  ctx.fill(); ctx.stroke();

  // Vaulted center glass dome
  ctx.fillStyle = '#bae6fd';
  ctx.beginPath(); ctx.arc(cx, baseY - 52, 42, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();

  // White iron ribs
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
  for (let x = cx - 80; x <= cx + 80; x += 26) {
    ctx.beginPath(); ctx.moveTo(x, baseY - 50); ctx.lineTo(x, baseY + 28); ctx.stroke();
  }
  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildLighthouse() {
  const { c, ctx } = makeCanvas(160, 260);
  const cx = 80, baseY = 205;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
  ctx.beginPath(); ctx.ellipse(cx + 12, baseY + 8, 44, 22, 0, 0, Math.PI * 2); ctx.fill();

  // Octagonal coastal base
  ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.6;
  roundRect(ctx, cx - 34, baseY - 18, 68, 36, 8); ctx.fill(); ctx.stroke();

  // Red-and-white striped tower shaft
  for (let i = 0; i < 6; i++) {
    const y = baseY - 18 - (i + 1) * 22;
    const w = 40 - i * 2.5;
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
    ctx.fillRect(cx - w / 2, y, w, 22);
    ctx.strokeRect(cx - w / 2, y, w, 22);
  }

  // Lantern room + golden beacon glow
  const topY = baseY - 150;
  ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.beginPath(); ctx.arc(cx, topY - 10, 32, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.fillRect(cx - 14, topY - 22, 28, 22);
  ctx.strokeRect(cx - 14, topY - 22, 28, 22);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath(); ctx.arc(cx, topY - 22, 16, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildGopuram() {
  const { c, ctx } = makeCanvas(220, 260);
  const cx = 110, baseY = 200;
  ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
  ctx.beginPath(); ctx.ellipse(cx + 10, baseY + 10, 74, 34, 0, 0, Math.PI * 2); ctx.fill();

  // Vibrant multi-tiered South Indian Gopuram tower
  const tiers = [
    { w: 132, h: 32, col: '#f59e0b' },
    { w: 110, h: 26, col: '#ec4899' },
    { w: 90, h: 24, col: '#0ea5e9' },
    { w: 72, h: 22, col: '#22c55e' },
    { w: 54, h: 20, col: '#f97316' },
    { w: 38, h: 18, col: '#eab308' }
  ];
  let curY = baseY + 10;
  ctx.strokeStyle = '#3b1d0a'; ctx.lineWidth = 2.4;
  tiers.forEach(t => {
    curY -= t.h;
    ctx.fillStyle = t.col;
    roundRect(ctx, cx - t.w / 2, curY, t.w, t.h, 4);
    ctx.fill(); ctx.stroke();
  });

  // Temple arched gateway at bottom
  ctx.fillStyle = '#451a03';
  ctx.beginPath(); ctx.arc(cx, baseY + 10, 18, Math.PI, 0); ctx.fill(); ctx.stroke();

  // Golden Kalasams on roof crest
  ctx.fillStyle = '#fde047';
  [-12, 0, 12].forEach(dx => {
    ctx.beginPath(); ctx.arc(cx + dx, curY - 6, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildCentralStation() {
  const { c, ctx } = makeCanvas(280, 230);
  const cx = 140, baseY = 172;
  ctx.fillStyle = 'rgba(15, 20, 25, 0.26)';
  ctx.fillRect(cx - 114, baseY - 22, 238, 62);

  // Iconic Red-Brick Heritage Railway Station (Chennai Central / CSMT / Howrah)
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#291010';
  ctx.lineWidth = 2.8;
  roundRect(ctx, cx - 116, baseY - 64, 232, 92, 6);
  ctx.fill(); ctx.stroke();

  // White sandstone arches along front
  ctx.fillStyle = '#fef3c7';
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.arc(cx + i * 28, baseY + 26, 9, Math.PI, 0); ctx.fill();
  }

  // Central Clock Tower rising above station
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(cx - 26, baseY - 122, 52, 74);
  ctx.strokeRect(cx - 26, baseY - 122, 52, 74);

  // Clock dial
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, baseY - 94, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Dome + side turrets
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath(); ctx.arc(cx, baseY - 122, 22, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  [-94, 94].forEach(dx => {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(cx + dx - 14, baseY - 92, 28, 34);
    ctx.strokeRect(cx + dx - 14, baseY - 92, 28, 34);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(cx + dx, baseY - 92, 13, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildGatewayOfIndia() {
  const { c, ctx } = makeCanvas(280, 260);
  const cx = 140, baseY = 196;
  ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
  ctx.beginPath(); ctx.ellipse(cx + 12, baseY + 10, 108, 42, 0, 0, Math.PI * 2); ctx.fill();

  // Yellow basalt stone steps
  ctx.fillStyle = '#c8a574'; ctx.strokeStyle = '#3b2916'; ctx.lineWidth = 2.8;
  roundRect(ctx, cx - 102, baseY - 22, 204, 48, 6); ctx.fill(); ctx.stroke();

  // Iconic Gateway of India massive triumphal arch body
  ctx.fillStyle = '#deb982';
  ctx.fillRect(cx - 92, baseY - 128, 184, 132);
  ctx.strokeRect(cx - 92, baseY - 128, 184, 132);

  // Grand central pointed seafront arch
  ctx.fillStyle = '#4a3420';
  ctx.beginPath();
  ctx.moveTo(cx - 34, baseY + 4);
  ctx.lineTo(cx - 34, baseY - 56);
  ctx.quadraticCurveTo(cx, baseY - 92, cx + 34, baseY - 56);
  ctx.lineTo(cx + 34, baseY + 4);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Two side arches
  [-66, 66].forEach(dx => {
    ctx.beginPath();
    ctx.arc(cx + dx, baseY - 30, 14, Math.PI, 0);
    ctx.lineTo(cx + dx + 14, baseY + 4);
    ctx.lineTo(cx + dx - 14, baseY + 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  });

  // 4 Iconic Corner Turrets + Central Dome
  [-88, -42, 42, 88].forEach(dx => {
    ctx.fillStyle = '#ecd0a2';
    ctx.fillRect(cx + dx - 10, baseY - 154, 20, 30);
    ctx.strokeRect(cx + dx - 10, baseY - 154, 20, 30);
    ctx.beginPath(); ctx.arc(cx + dx, baseY - 154, 11, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  ctx.fillStyle = '#d4aa6e';
  ctx.beginPath(); ctx.arc(cx, baseY - 128, 28, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildTajHotel() {
  const { c, ctx } = makeCanvas(240, 220);
  const cx = 120, baseY = 166;
  ctx.fillStyle = 'rgba(15, 20, 25, 0.25)';
  ctx.fillRect(cx - 94, baseY - 22, 198, 56);

  ctx.fillStyle = '#f5ebe0'; ctx.strokeStyle = '#3b2314'; ctx.lineWidth = 2.6;
  ctx.fillRect(cx - 96, baseY - 76, 192, 102); ctx.strokeRect(cx - 96, baseY - 76, 192, 102);

  // Signature Red Terracotta Taj Palace Dome!
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath(); ctx.arc(cx, baseY - 76, 36, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.arc(cx, baseY - 116, 6, 0, Math.PI * 2); ctx.fill();

  [-68, 68].forEach(dx => {
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath(); ctx.arc(cx + dx, baseY - 76, 16, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildAguada() {
  const { c, ctx } = makeCanvas(260, 230);
  const cx = 130, baseY = 172;
  ctx.fillStyle = 'rgba(20, 15, 10, 0.26)';
  ctx.beginPath(); ctx.ellipse(cx + 10, baseY + 12, 104, 48, 0, 0, Math.PI * 2); ctx.fill();

  // Weathered laterite stone Portuguese fort rampart
  ctx.fillStyle = '#9a6b4c'; ctx.strokeStyle = '#3b2113'; ctx.lineWidth = 2.8;
  roundRect(ctx, cx - 96, baseY - 46, 192, 78, 12); ctx.fill(); ctx.stroke();

  // Iconic White Circular Aguada Lighthouse inside fort!
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(cx - 18, baseY - 122, 36, 94);
  ctx.strokeRect(cx - 18, baseY - 122, 36, 94);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath(); ctx.arc(cx, baseY - 122, 19, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildBasilica() {
  const { c, ctx } = makeCanvas(240, 230);
  const cx = 120, baseY = 172;
  ctx.fillStyle = 'rgba(20, 15, 10, 0.25)';
  ctx.fillRect(cx - 86, baseY - 20, 182, 54);

  // Iconic laterite-terracotta Bom Jesus Baroque facade
  ctx.fillStyle = '#a44a2a'; ctx.strokeStyle = '#3b1509'; ctx.lineWidth = 2.8;
  ctx.fillRect(cx - 82, baseY - 82, 164, 108); ctx.strokeRect(cx - 82, baseY - 82, 164, 108);

  // Stepped baroque gable + cross
  ctx.beginPath();
  ctx.moveTo(cx - 56, baseY - 82);
  ctx.quadraticCurveTo(cx, baseY - 134, cx + 56, baseY - 82);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 138); ctx.lineTo(cx, baseY - 114);
  ctx.moveTo(cx - 9, baseY - 128); ctx.lineTo(cx + 9, baseY - 128);
  ctx.stroke();

  // 3 arched doors
  ctx.fillStyle = '#451a03';
  [-42, 0, 42].forEach(dx => {
    ctx.beginPath(); ctx.arc(cx + dx, baseY + 26, 13, Math.PI, 0); ctx.fill();
  });
  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildBeachShack() {
  const { c, ctx } = makeCanvas(210, 180);
  const cx = 105, baseY = 122;
  ctx.fillStyle = 'rgba(15, 20, 25, 0.22)';
  ctx.beginPath(); ctx.ellipse(cx + 8, baseY + 12, 86, 44, 0, 0, Math.PI * 2); ctx.fill();

  // Thatched golden palm-leaf shack roof
  ctx.fillStyle = '#d97706'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.8;
  roundRect(ctx, cx - 72, baseY - 46, 144, 82, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  roundRect(ctx, cx - 60, baseY - 34, 120, 58, 8); ctx.fill(); ctx.stroke();

  // Colorful Goa Beach Umbrellas on side!
  [[-66, 28, '#ec4899'], [68, 26, '#06b6d4']].forEach(([dx, dy, col]) => {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(cx + dx, baseY + dy, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx + dx, baseY + dy, 5, 0, Math.PI * 2); ctx.fill();
  });

  ctx.fillStyle = '#451a03';
  ctx.font = '900 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('BEACH SHACK', cx, baseY - 2);
  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildVictoriaMemorial() {
  const { c, ctx } = makeCanvas(300, 260);
  const cx = 150, baseY = 192;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath(); ctx.ellipse(cx + 12, baseY + 12, 118, 52, 0, 0, Math.PI * 2); ctx.fill();

  // Glistening White Makrana Marble Palace!
  ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#475569'; ctx.lineWidth = 2.6;
  roundRect(ctx, cx - 114, baseY - 62, 228, 92, 8); ctx.fill(); ctx.stroke();

  // Corner Cupola Domes
  [-92, 92].forEach(dx => {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(cx + dx - 18, baseY - 94, 36, 40);
    ctx.strokeRect(cx + dx - 18, baseY - 94, 36, 40);
    ctx.beginPath(); ctx.arc(cx + dx, baseY - 94, 18, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  // Iconic Tall Central White Marble Dome + Golden Angel of Victory!
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 38, baseY - 104, 76, 52);
  ctx.strokeRect(cx - 38, baseY - 104, 76, 52);
  ctx.beginPath(); ctx.arc(cx, baseY - 104, 38, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#eab308';
  ctx.beginPath(); ctx.arc(cx, baseY - 150, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Grand central arch
  ctx.fillStyle = '#64748b';
  ctx.beginPath(); ctx.arc(cx, baseY + 30, 20, Math.PI, 0); ctx.fill();

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

function buildHowrahBridge() {
  const { c, ctx } = makeCanvas(300, 220);
  const cx = 150, baseY = 152;

  // Steel-grey iconic cantilever Howrah Bridge truss arches!
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 130, baseY + 12);
  ctx.lineTo(cx - 64, baseY - 104);
  ctx.lineTo(cx, baseY - 46);
  ctx.lineTo(cx + 64, baseY - 104);
  ctx.lineTo(cx + 130, baseY + 12);
  ctx.stroke();

  // Steel lattice braces
  ctx.lineWidth = 2.2;
  for (let x = cx - 110; x <= cx + 110; x += 22) {
    ctx.beginPath(); ctx.moveTo(x, baseY + 12); ctx.lineTo(x, baseY - 52); ctx.stroke();
  }

  // Twin Main Riveted Steel Pylons
  ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3;
  [-64, 64].forEach(dx => {
    ctx.fillRect(cx + dx - 14, baseY - 112, 28, 128);
    ctx.strokeRect(cx + dx - 14, baseY - 112, 28, 128);
  });

  return { canvas: c, anchorX: cx, anchorY: baseY };
}

// Mockup-Grade Serrated Tropical Palm Tree (notched palm fronds + dark midribs + soft shadow!)
function buildPalmTree() {
  const { c, ctx } = makeCanvas(148, 148);
  const cx = 74, cy = 74;

  // Soft cast shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath(); ctx.arc(cx + 8, cy + 9, 46, 0, Math.PI * 2); ctx.fill();

  // 8 sweeping serrated palm fronds (alternating rich & sunlit green)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.18;
    const len = i % 2 === 0 ? 58 : 50;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#4d8b38' : '#65a844';
    ctx.strokeStyle = '#1d3b17';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    // Serrated upper edge
    ctx.lineTo(14, -9); ctx.lineTo(18, -5);
    ctx.lineTo(30, -13); ctx.lineTo(34, -7);
    ctx.lineTo(46, -11); ctx.lineTo(len, 0);
    // Serrated lower edge
    ctx.lineTo(46, 11); ctx.lineTo(34, 7);
    ctx.lineTo(30, 13); ctx.lineTo(18, 5);
    ctx.lineTo(14, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central leaf midrib
    ctx.strokeStyle = '#2d5722';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(len - 5, 0); ctx.stroke();
    ctx.restore();
  }

  // Crown coconuts center
  ctx.fillStyle = '#5c3a21';
  ctx.strokeStyle = '#1f140c';
  ctx.lineWidth = 1.6;
  [[-4, -3], [4, -2], [0, 4]].forEach(([dx, dy]) => {
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  return { canvas: c, anchorX: cx, anchorY: cy };
}

// Mumbai Kaali-Peeli & Kolkata Yellow Ambassador Taxi (faces RIGHT along +X)
function buildCityTaxi(variant = 'mumbai', damaged = false) {
  const { c, ctx } = makeCanvas(104, 64);
  const cx = 52, cy = 32;
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  roundRect(ctx, cx - 36, cy - 18, 76, 42, 11); ctx.fill();

  const bodyCol = damaged ? '#44403c' : variant === 'mumbai' ? '#18181b' : '#eab308';
  const roofCol = damaged ? '#78716c' : variant === 'mumbai' ? '#facc15' : '#fde047';

  ctx.fillStyle = bodyCol; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 2.6;
  roundRect(ctx, cx - 38, cy - 20, 76, 40, 12); ctx.fill(); ctx.stroke();

  // Taxi roof
  ctx.fillStyle = roofCol;
  roundRect(ctx, cx - 22, cy - 15, 40, 30, 7); ctx.fill(); ctx.stroke();

  // Windshield
  ctx.fillStyle = '#bae6fd';
  roundRect(ctx, cx + 16, cy - 13, 10, 26, 3); ctx.fill(); ctx.stroke();

  // Headlights
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath(); ctx.arc(cx + 35, cy - 11, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 35, cy + 11, 3.5, 0, Math.PI * 2); ctx.fill();

  return { canvas: c, anchorX: cx, anchorY: cy };
}

let _cache = null;

export function getSprites() {
  if (_cache) return _cache;
  _cache = {
    // Hyderabad
    charminar: buildCharminar(),
    buddha: buildBuddha(),
    cybertowers: buildCyberTowers(),
    ikea: buildIkea(),
    golconda: buildGolconda(),
    clocktower: buildClockTower(),
    uppal: buildUppalStadium(),
    durgambridge: buildDurgamBridgePylon(),
    falaknuma: buildPalaceOrMuseum('falaknuma'),
    salarjung: buildPalaceOrMuseum('salarjung'),
    airport: buildAirportTower('AIRPORT'),
    rgia: buildAirportTower('RGIA SOUTH'),
    thub: buildTHub(),
    ramoji: buildRamojiGate(),
    metrostation: buildMetroStation(),
    gachibowli: buildUppalStadium(),
    kphb: buildGenericBuilding('#cbd5e1', '#64748b', 'BAZAAR HUB'),
    villa: buildGenericBuilding('#e7e5e4', '#a8a29e', 'CITY VILLA'),
    paradise: buildGenericBuilding('#fef3c7', '#d97706', 'PARADISE'),

    // Bengaluru, Chennai, Mumbai, Goa, Kolkata Landmarks
    vidhanasoudha: buildVidhanaSoudha(),
    lalbagh: buildLalbaghGlassHouse(),
    lighthouse: buildLighthouse(),
    gopuram: buildGopuram(),
    centralstation: buildCentralStation(),
    gateway: buildGatewayOfIndia(),
    tajhotel: buildTajHotel(),
    aguada: buildAguada(),
    basilica: buildBasilica(),
    beachshack: buildBeachShack(),
    victoria: buildVictoriaMemorial(),
    howrahbridge: buildHowrahBridge(),

    // Regional Bilingual Street Stalls
    stall_chai: buildBazaarStall('#f97316', 'IRANI CHAI', 'చాయ్'),
    stall_biryani: buildBazaarStall('#0ea5e9', 'BIRYANI', 'బిర్యానీ'),
    stall_pearls: buildBazaarStall('#db2777', 'PEARLS', 'ముత్యాలు'),
    stall_nimrah: buildBazaarStall('#16a34a', 'NIMRAH', 'నిమ్రా'),
    stall_kaapi: buildBazaarStall('#b45309', 'FILTER KAAPI', 'ಕಾಫಿ'),
    stall_dosa: buildBazaarStall('#16a34a', 'MASALA DOSA', 'ದೋಸೆ'),
    stall_mtr: buildBazaarStall('#dc2626', 'MTR TIFFIN', 'ಎಂಟಿಆರ್'),
    stall_coffee_tn: buildBazaarStall('#b45309', 'FILTER COFFEE', 'காபி'),
    stall_idli: buildBazaarStall('#16a34a', 'IDLI DOSA', 'இட்லி'),
    stall_silks: buildBazaarStall('#db2777', 'T.NAGAR SILKS', 'பட்டு'),
    stall_vadapav: buildBazaarStall('#f97316', 'VADA PAV', 'वडा पाव'),
    stall_pavbhaji: buildBazaarStall('#dc2626', 'PAV BHAJI', 'पाव भाजी'),
    stall_bhel: buildBazaarStall('#0ea5e9', 'CHOWPATTY', 'भेल पुरी'),
    stall_shack: buildBazaarStall('#0ea5e9', 'BEACH SHACK', 'GOA VIBES'),
    stall_fishcurry: buildBazaarStall('#f97316', 'FISH CURRY', 'KONKAN'),
    stall_feni: buildBazaarStall('#db2777', "TITO'S BAR", 'SUNSET'),
    stall_mishti: buildBazaarStall('#f97316', 'MISHTI DOI', 'মিষ্টি দই'),
    stall_roll: buildBazaarStall('#dc2626', 'KATHI ROLL', 'রোল'),
    stall_phuchka: buildBazaarStall('#16a34a', 'PHUCHKA', 'ফুচকা'),
    stall_chaa: buildBazaarStall('#0ea5e9', 'CHAA', 'চা'),

    // Vehicles & Nature
    auto: buildAuto(false),
    auto_damaged: buildAuto(true),
    taxi_mumbai: buildCityTaxi('mumbai', false),
    taxi_mumbai_damaged: buildCityTaxi('mumbai', true),
    taxi_kolkata: buildCityTaxi('kolkata', false),
    taxi_kolkata_damaged: buildCityTaxi('kolkata', true),
    bus: buildBus(),
    gulmohar: buildGulmohar(),
    bush: buildLushBush(),
    bench: buildParkBench(),
    palm: buildPalmTree(),
    boulder: buildBoulder(),
    crate: buildCrate(false),
    crate_gold: buildCrate(true),
    biryani: buildItemIcon('biryani'),
    chai: buildItemIcon('chai'),
    biscuit: buildItemIcon('biscuit')
  };
  return _cache;
}

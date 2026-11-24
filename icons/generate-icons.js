/**
 * Generate PWA icons as SVG files (they work as icons too)
 * These are base64-encoded PNG icons generated via Canvas API
 * Run this script in Node.js to generate actual PNG files,
 * OR serve SVG files as icons (browsers accept both)
 */

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const outputDir = __dirname;

function drawIcon(canvas, size) {
  const ctx = canvas.getContext('2d');
  const r = size * 0.18; // corner radius

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#16a34a');
  grad.addColorStop(1, '#22c55e');

  // Rounded rect
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(size - r, 0);
  ctx.quadraticCurveTo(size, 0, size, r);
  ctx.lineTo(size, size - r);
  ctx.quadraticCurveTo(size, size, size - r, size);
  ctx.lineTo(r, size);
  ctx.quadraticCurveTo(0, size, 0, size - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // House icon
  const cx = size / 2;
  const cy = size / 2;
  const scale = size / 192;

  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Roof
  const roofH = 48 * scale;
  const roofW = 80 * scale;
  const roofY = cy - 30 * scale;
  ctx.beginPath();
  ctx.moveTo(cx, roofY - roofH / 2);
  ctx.lineTo(cx + roofW / 2, roofY + roofH / 2);
  ctx.lineTo(cx - roofW / 2, roofY + roofH / 2);
  ctx.closePath();
  ctx.fill();

  // House body
  const bodyW = 64 * scale;
  const bodyH = 44 * scale;
  const bodyX = cx - bodyW / 2;
  const bodyY = roofY + roofH / 2;
  ctx.fillRect(bodyX, bodyY, bodyW, bodyH);

  // Door
  const doorW = 18 * scale;
  const doorH = 26 * scale;
  const doorX = cx - doorW / 2;
  const doorY = bodyY + bodyH - doorH;
  ctx.fillStyle = grad;
  ctx.fillRect(doorX, doorY, doorW, doorH);

  // Exclamation mark (report symbol)
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const exX = cx + 20 * scale;
  const exY = cy - 36 * scale;
  ctx.beginPath();
  ctx.arc(exX, exY, 8 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16a34a';
  ctx.font = `bold ${12 * scale}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', exX, exY);
}

sizes.forEach(size => {
  try {
    const canvas = createCanvas(size, size);
    drawIcon(canvas, size);
    const buffer = canvas.toBuffer('image/png');
    const outPath = path.join(outputDir, `icon-${size}x${size}.png`);
    fs.writeFileSync(outPath, buffer);
    console.log(`Generated: icon-${size}x${size}.png`);
  } catch (e) {
    console.error(`Failed ${size}:`, e.message);
  }
});

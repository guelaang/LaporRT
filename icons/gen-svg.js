/**
 * Generate PWA PNG icons using pure Node.js (no canvas dependency)
 * Creates minimal valid PNG files with the app icon design
 */

const fs = require('fs');
const path = require('path');

// Minimal PNG generator using raw binary
// Since we can't use canvas without installing packages,
// we'll create valid SVG files and reference them

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const outputDir = __dirname;

// Create SVG icon content
const createSVG = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#16a34a"/>
      <stop offset="100%" style="stop-color:#22c55e"/>
    </linearGradient>
    <clipPath id="rounded">
      <rect width="${size}" height="${size}" rx="${size * 0.18}" ry="${size * 0.18}"/>
    </clipPath>
  </defs>
  <!-- Background -->
  <rect width="${size}" height="${size}" rx="${size * 0.18}" ry="${size * 0.18}" fill="url(#bg)"/>
  <!-- House icon (scaled to size) -->
  <g transform="translate(${size/2}, ${size/2 - size*0.03}) scale(${size/192})">
    <!-- Roof -->
    <polygon points="0,-44 46,4 -46,4" fill="white" opacity="0.95"/>
    <!-- Body -->
    <rect x="-32" y="4" width="64" height="40" fill="white" opacity="0.95"/>
    <!-- Door -->
    <rect x="-10" y="20" width="20" height="24" fill="#16a34a"/>
  </g>
  <!-- Alert badge -->
  <circle cx="${size*0.72}" cy="${size*0.28}" r="${size*0.12}" fill="white" opacity="0.9"/>
  <text x="${size*0.72}" y="${size*0.28}" text-anchor="middle" dominant-baseline="central" font-family="Arial,sans-serif" font-weight="bold" font-size="${size*0.14}" fill="#16a34a">!</text>
</svg>`;

// Write SVG files for each size (browsers can use SVG as icons)
sizes.forEach(size => {
  const svgPath = path.join(outputDir, `icon-${size}x${size}.svg`);
  fs.writeFileSync(svgPath, createSVG(size));
  console.log(`Created: icon-${size}x${size}.svg`);
});

console.log('Done! Note: For production, convert SVGs to PNGs.');
console.log('The manifest.json needs to reference .png files.');
console.log('Update manifest.json "src" values to .svg for browser compatibility.');

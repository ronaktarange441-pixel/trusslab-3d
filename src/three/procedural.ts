/**
 * Procedurally generated materials, textures and sprites — no external assets,
 * fonts or 3D model URLs, so the application runs 100% offline.
 */
import * as THREE from 'three';

/** Amber safety-band texture for zero-force members (dashed/striped look). */
export function makeWarningStripeTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#92400e';
  for (let y = 0; y < size; y += 14) {
    ctx.fillRect(0, y, size, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export interface LabelStyle {
  fontSize?: number;
  bg?: string;
  fg?: string;
  padding?: number;
}

/** Crisp canvas-text sprite (used for "0 kN" zero-force tags). */
export function makeTextSprite(text: string, style: LabelStyle = {}): THREE.Sprite {
  const fontSize = style.fontSize ?? 44;
  const padding = style.padding ?? 12;
  const bg = style.bg ?? '#d97706';
  const fg = style.fg ?? '#ffffff';
  const font = `700 ${fontSize}px "Segoe UI", ui-sans-serif, system-ui, sans-serif`;

  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const textWidth = probe.measureText(text).width;

  const w = Math.ceil(textWidth + padding * 2);
  const h = Math.ceil(fontSize * 1.5);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const r = Math.min(8, h / 2);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(w - r, 0);
  ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h - r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r, h);
  ctx.quadraticCurveTo(0, h, 0, h - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(2, w / 60);
  ctx.stroke();

  ctx.font = font;
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(w * 0.007, h * 0.007, 1);
  return sprite;
}

// Lettering: one sheet of painted shop names, window stickers and number plates, shared by every front and every car.
import * as THREE from 'three';
export const NAMES = ['Harbour Hardware', 'Corner Grocery', 'Second Tide Books', 'Finch & Daughter', 'Low Bridge Records', 'Paper Lantern', 'Atlas Shoe Repair', 'Bright Thread', 'Weatherall Optics', 'Gull Street Pharmacy', 'North Pier Florist', 'Tin Drum Toys', 'Okafor Electric', 'Marigold Fabrics',
  'Blue Kettle Cafe', 'Salt & Barley', 'Noodle Ferry', 'The Late Plate', 'Ember Pizza', 'Three Anchors', 'Golden Ladle', 'Morning Bagel', 'Cinder Coffee', 'Pearl Oyster Bar', 'Saffron House', 'Little Harbour Deli', 'Pie & Lantern', 'Slow Boat Tea'];
export function letterSheet() {
  const c = typeof document === 'undefined' ? null : document.createElement('canvas'); if (!c) return new THREE.Texture(); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const F = ['600 44px Georgia,serif', '700 40px Arial,sans-serif', 'italic 600 46px Georgia,serif', '800 38px "Arial Narrow",Arial,sans-serif'];
  NAMES.forEach((n, i) => { const X = i % 2 * 512, Y = Math.floor(i / 2) * 64, k = i * 7 % 4; x.font = F[k]; const t = k === 1 || k === 3 ? n.toUpperCase() : n, w = x.measureText(t).width; x.save(); x.translate(X + 256, Y + 34); x.scale(Math.min(1, 488 / w), 1); x.fillText(t, 0, 0); x.restore(); });
  // sixteen plates, dark on light, in the last two rows
  for (let i = 0; i < 16; i++) { const X = i % 8 * 128, Y = 896 + Math.floor(i / 8) * 64; x.fillStyle = '#e8e8e0'; x.fillRect(X, Y, 128, 64); x.strokeStyle = '#3d4a63'; x.lineWidth = 3; x.strokeRect(X + 5, Y + 5, 118, 54); x.fillStyle = '#27406e'; x.font = '700 11px Arial'; x.fillText('LONGLINE CITY', X + 64, Y + 14); x.fillStyle = '#16233c'; x.font = '800 30px "Arial Narrow",Arial'; const L = 'ABCDEFGHJKLMNPRSTVWXYZ', a = k => L[(i * 13 + k * 7 + i * k * 5) % 22]; x.fillText(a(1) + a(2) + a(3) + ' ' + String(1000 + (i * 7919 + 431) % 9000), X + 64, Y + 38, 104); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
let sheet = null; export const letters = () => sheet ||= letterSheet();

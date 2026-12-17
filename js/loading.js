'use strict';
// iOS/Safari до 16 и старые Chrome: нет roundRect — без него экран загрузки падал
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { const rr = Math.max(0, Math.min(Array.isArray(r) ? r[0] : (r || 0), Math.abs(w) / 2, Math.abs(h) / 2)); this.moveTo(x + rr, y); this.arcTo(x + w, y, x + w, y + h, rr); this.arcTo(x + w, y + h, x, y + h, rr); this.arcTo(x, y + h, x, y, rr); this.arcTo(x, y, x + w, y, rr); this.closePath(); };
}
// Safari (и iOS) не умеет ctx.filter — размытие рисуем сами: уменьшаем и растягиваем обратно (приближённо к blur(px))
const CANVAS_FILTER_OK = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
function blurDraw(dst, src, w, h, px) {
  if (CANVAS_FILTER_OK) { dst.filter = 'blur(' + px + 'px)'; dst.drawImage(src, 0, 0, w, h); dst.filter = 'none'; return; }
  const k = Math.max(2, Math.round(px * 1.6)), sw = Math.max(1, Math.ceil(w / k)), sh = Math.max(1, Math.ceil(h / k));
  const t = document.createElement('canvas'); t.width = sw; t.height = sh;
  const tc = t.getContext('2d'); tc.imageSmoothingEnabled = true; tc.drawImage(src, 0, 0, sw, sh);
  const sm = dst.imageSmoothingEnabled; dst.imageSmoothingEnabled = true; dst.drawImage(t, 0, 0, sw, sh, 0, 0, w, h); dst.imageSmoothingEnabled = sm;
}
// Only pages that actually mount the original scene need its animation code.
if (document.getElementById('load-cv') && document.getElementById('loading')?.dataset.scene !== 'fantasy') {
  const legacyScene = document.createElement('script');
  legacyScene.src = new URL('legacy-loading-scene.js', document.currentScript.src).href;
  document.head.appendChild(legacyScene);
}

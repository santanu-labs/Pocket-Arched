// Air Strings — the arcade tile: a picture taken in the game itself.
let shot = null;
export async function drawPreview(canvas) {
  shot ||= fetch('/games/air-strings/still.jpg').then(r => r.blob()).then(b => createImageBitmap(b)); const s = await shot.catch(() => { shot = null; }), w = canvas.clientWidth, h = canvas.clientHeight; if (!s || !w || !h) return;
  const d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); const k = Math.max(canvas.width / s.width, canvas.height / s.height);
  canvas.getContext('2d').drawImage(s, (canvas.width - s.width * k) / 2, (canvas.height - s.height * k) * 0.5, s.width * k, s.height * k);
}

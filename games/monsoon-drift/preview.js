// Monsoon Drift — the arcade tile: a picture taken in the game itself, so the home page never has to build the whole race track.
let shot = null;
export async function drawPreview(canvas) {
  shot ||= fetch('/games/monsoon-drift/still.jpg').then(r => r.blob()).then(b => createImageBitmap(b)); const s = await shot.catch(() => { shot = null; }), w = canvas.clientWidth, h = canvas.clientHeight; if (!s || !w || !h) return;
  const d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); const k = Math.max(canvas.width / s.width, canvas.height / s.height);
  canvas.getContext('2d').drawImage(s, (canvas.width - s.width * k) / 2, (canvas.height - s.height * k) * 0.7, s.width * k, s.height * k);
}

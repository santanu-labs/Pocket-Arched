// Air Strings — the replay: camera, strings and music, put together on this phone and kept only until you save it or leave.
import { Film as Base } from '/games/loud-bird/replay.js';
export { canFilm, shareFile } from '/games/loud-bird/replay.js';
export class Film extends Base {
  begin(ac, out, W, H) { this.start(ac, {}, out, W, H); }
  frame(now, video, cam, gl, hud) {
    if (!this.on || now - this.last < 30) return; if (now - this.t0 > 90000) { this.stop(); return; } this.last = now; const { g, c, k } = this, w = c.width, h = c.height;
    if (cam && video.videoWidth) { const s = Math.max(w / video.videoWidth, h / video.videoHeight), vw = video.videoWidth * s, vh = video.videoHeight * s; g.save(); g.translate(w, 0); g.scale(-1, 1); g.drawImage(video, (w - vw) / 2, (h - vh) / 2, vw, vh); g.restore(); g.fillStyle = 'rgba(30,10,36,.2)'; g.fillRect(0, 0, w, h); }
    g.drawImage(gl, 0, 0, w, h); g.save(); g.scale(k, k); g.textAlign = 'center'; g.lineJoin = 'round'; const say = (t, y, z, col) => { g.font = `900 ${z}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; g.lineWidth = z * 0.2; g.strokeStyle = 'rgba(38,12,42,.6)'; g.strokeText(t, this.W / 2, y); g.fillStyle = col; g.fillText(t, this.W / 2, y); }; if (hud.big) say(hud.big, 50, 28, '#fff'); say('Air Strings', this.H - 18, 17, '#ffd27a'); g.restore();
  }
}

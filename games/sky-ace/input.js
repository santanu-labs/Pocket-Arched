// Sky Ace — controls. Tilt (the phone is the stick), a touch stick, the keyboard and game
// controllers all feed one set of values: pitch (+ = pull), roll (+ = right), yaw, throttle.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const D2R = Math.PI / 180;

export function createInput(settings) {
  const st = { pitch: 0, roll: 0, yaw: 0, throttle: 0.72, airbrake: false };
  const listeners = {};
  const on = (name, fn) => (listeners[name] = fn);
  const emit = (name, arg) => listeners[name] && listeners[name](arg);

  // ---------------- keyboard ----------------
  const keys = new Set();
  const GAME_KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'KeyB', 'Space', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract']);
  let usedKeys = false;
  addEventListener('keydown', e => {
    if (e.metaKey || e.altKey) return;
    if (GAME_KEYS.has(e.code)) { e.preventDefault(); keys.add(e.code); usedKeys = true; }
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') emit('fire');
    else if (e.code === 'KeyC') emit('camera');
    else if (e.code === 'KeyP' || e.code === 'Escape') emit('pause');
    else if (e.code === 'KeyR') emit('recenter');
    else if (/^Digit[0-9]$/.test(e.code)) { const d = +e.code.slice(5); st.throttle = d === 0 ? 1 : d / 9 * 0.8; usedKeys = true; }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const kv = { pitch: 0, roll: 0, yaw: 0 };

  // ---------------- tilt ----------------
  const tilt = { on: false, ok: false, g: [0, 0, -1], wheel0: 0, tilt0: -0.6, wheel: 0, tilt: 0, sp: 0, sr: 0 };
  function onOrientation(e) {
    if (e.beta == null || e.gamma == null) return;
    const b = e.beta * D2R, c = e.gamma * D2R;
    // gravity in the device's own axes (x right, y up the screen in portrait, z out of the screen)
    const gx = Math.sin(c) * Math.cos(b), gy = -Math.sin(b), gz = -Math.cos(b) * Math.cos(c);
    tilt.g = [gx, gy, gz];
    // Steering = turning the phone like a wheel, measured in the screen's plane. It is taken
    // relative to how the phone was held at calibration, so it works in either landscape way round.
    tilt.wheel = Math.atan2(gx, -gy);
    tilt.inPlane = Math.hypot(gx, gy);
    tilt.tilt = Math.asin(clamp(gz, -1, 1));      // top of the phone away (−) or toward you (+)
    tilt.ok = true;
  }
  async function enableTilt() {
    const D = window.DeviceOrientationEvent;
    if (!D) throw new Error('no-sensor');
    if (typeof D.requestPermission === 'function') {
      const r = await D.requestPermission();
      if (r !== 'granted') throw new Error('denied');
    }
    addEventListener('deviceorientation', onOrientation);
    tilt.on = true;
    // wait briefly for the first reading
    const until = performance.now() + 1500;
    while (!tilt.ok && performance.now() < until) await new Promise(r => setTimeout(r, 50));
    if (!tilt.ok) throw new Error('no-sensor');
    recenter();
  }
  function recenter() { tilt.wheel0 = tilt.wheel; tilt.tilt0 = tilt.tilt; }
  addEventListener('orientationchange', () => setTimeout(recenter, 400));
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const curve = (x, dead) => { const s = Math.sign(x), a = Math.abs(x); return a < dead ? 0 : s * clamp((a - dead) / (1 - dead), 0, 1); };

  // ---------------- touch: stick on the left, throttle on the right ----------------
  const touch = { stickId: null, sx: 0, sy: 0, x: 0, y: 0, thrId: null, active: false };
  let stickEl = null, knobEl = null, thrEl = null, thrFill = null;
  function bindTouch(els) {
    ({ stickEl, knobEl, thrEl, thrFill } = els);
    const area = els.area;
    area.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && !settings.mouseStick) return;
      const r = thrEl.getBoundingClientRect();
      if (e.clientX >= r.left - 30 && e.clientY >= r.top - 40 && e.clientY <= r.bottom + 40) { touch.thrId = e.pointerId; setThrottleFrom(e.clientY); }
      else if (settings.control === 'touch' && e.clientX < innerWidth * 0.6 && touch.stickId === null) {
        touch.stickId = e.pointerId; touch.sx = touch.x = e.clientX; touch.sy = touch.y = e.clientY;
        stickEl.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; stickEl.classList.add('on'); knobEl.style.transform = '';
      } else { if (settings.control === 'tilt' && e.clientX < innerWidth * 0.6) emit('fire'); return; }     // tilting: the free left side is a second trigger
      try { area.setPointerCapture(e.pointerId); } catch {}
      e.preventDefault();
    });
    area.addEventListener('pointermove', e => {
      if (e.pointerId === touch.thrId) setThrottleFrom(e.clientY);
      else if (e.pointerId === touch.stickId) {
        touch.x = e.clientX; touch.y = e.clientY;
        const dx = clamp(touch.x - touch.sx, -70, 70), dy = clamp(touch.y - touch.sy, -70, 70);
        knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      }
    });
    const up = e => {
      if (e.pointerId === touch.thrId) touch.thrId = null;
      if (e.pointerId === touch.stickId) { touch.stickId = null; stickEl.classList.remove('on'); }
    };
    area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up);
  }
  function setThrottleFrom(y) {
    const r = thrEl.getBoundingClientRect();
    st.throttle = clamp(1 - (y - r.top) / r.height, 0, 1);
  }

  // ---------------- update: blend all sources ----------------
  function update(dt) {
    const inv = settings.invert ? -1 : 1;
    const sens = settings.sens || 1;
    // keyboard, ramped for smoothness. Flight convention: up/W pushes the nose down.
    const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
    const tp = (k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW')) * inv, tr = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), ty = k('KeyE', 'KeyE') - k('KeyQ', 'KeyQ');
    const ramp = (cur, tgt, rate) => cur + clamp(tgt - cur, -rate * dt, rate * dt);
    kv.pitch = ramp(kv.pitch, tp, tp ? 2.6 : 5); kv.roll = ramp(kv.roll, tr, tr ? 3.5 : 6); kv.yaw = ramp(kv.yaw, ty, 4);
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal') || keys.has('NumpadAdd')) st.throttle = Math.min(1, st.throttle + dt * 0.45);
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus') || keys.has('NumpadSubtract')) st.throttle = Math.max(0, st.throttle - dt * 0.45);
    let pitch = kv.pitch, roll = kv.roll, yaw = kv.yaw;
    st.airbrake = keys.has('KeyB') || !!st.airbrakeTouch;

    // tilt
    if (settings.control === 'tilt' && tilt.on && tilt.ok) {
      const flatFade = clamp((tilt.inPlane - 0.18) / 0.2, 0, 1);       // near flat the wheel angle is meaningless
      const rRaw = curve(wrap(tilt.wheel - tilt.wheel0) / (24 * D2R / sens), 0.06) * flatFade;
      const pRaw = curve((tilt.tilt - tilt.tilt0) / (18 * D2R / sens), 0.07) * inv;
      const a = 1 - Math.exp(-dt / 0.05);
      tilt.sr += (clamp(rRaw, -1, 1) - tilt.sr) * a; tilt.sp += (clamp(pRaw, -1, 1) - tilt.sp) * a;
      roll += tilt.sr; pitch += tilt.sp;
    }
    // touch stick: drag down = pull
    if (touch.stickId !== null) {
      roll += clamp((touch.x - touch.sx) / 70, -1, 1);
      pitch += clamp((touch.y - touch.sy) / 70, -1, 1) * inv;
    }
    // game controller
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const dz = v => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88);
      roll += dz(p.axes[0] || 0); pitch += dz(p.axes[1] || 0) * inv; yaw += dz(p.axes[2] || 0) * 0.8;
      const rt = p.buttons[7]?.value || 0, lt = p.buttons[6]?.value || 0;
      st.throttle = clamp(st.throttle + (rt - lt) * dt * 0.6, 0, 1);
      if (p.buttons[1]?.pressed) st.airbrake = true;
      const pressed = i => p.buttons[i]?.pressed;
      if (pressed(0) && !p._a) emit('fire'); p._a = pressed(0);
      if (pressed(3) && !p._y) emit('camera'); p._y = pressed(3);
      if (pressed(9) && !p._s) emit('pause'); p._s = pressed(9);
    }
    st.pitch = clamp(pitch, -1, 1); st.roll = clamp(roll, -1, 1); st.yaw = clamp(yaw, -1, 1);
    if (thrFill) thrFill.style.clipPath = `inset(${((1 - st.throttle) * 100).toFixed(1)}% 0 0 0)`;
    return st;
  }

  return {
    st, on, update, bindTouch, enableTilt, recenter,
    get tiltReady() { return tilt.on && tilt.ok; },
    get usedKeys() { return usedKeys; },
    reset(thr) { st.throttle = thr; kv.pitch = kv.roll = kv.yaw = 0; tilt.sp = tilt.sr = 0; touch.stickId = null; },
  };
}

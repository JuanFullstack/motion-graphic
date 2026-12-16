export const EASING_CURVES = {
  linear: t => t,
  easeOut: t => 1 - Math.pow(1 - t, 3),
  easeInOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  expoOut: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  backOut: t => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
};

export function evalKeyframedNumber(clip, propName, localTimeSec, fallbackValue) {
  const kfs = clip?.keyframes?.[propName];
  if (!Array.isArray(kfs) || kfs.length === 0) return fallbackValue;
  const sorted = [...kfs].sort((a, b) => a.t - b.t);
  if (localTimeSec <= sorted[0].t) return Number(sorted[0].v);
  if (localTimeSec >= sorted[sorted.length - 1].t) return Number(sorted[sorted.length - 1].v);

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (localTimeSec >= a.t && localTimeSec <= b.t) {
      const span = Math.max(0.0001, b.t - a.t);
      const rawT = (localTimeSec - a.t) / span;
      const easeFn = EASING_CURVES[b.ease || a.ease || 'easeOut'] || EASING_CURVES.linear;
      const k = easeFn(Math.max(0, Math.min(1, rawT)));
      return Number(a.v) + (Number(b.v) - Number(a.v)) * k;
    }
  }
  return fallbackValue;
}

export function getClipTransformAt(clip, localTimeSec) {
  const tr = clip.transform || {};
  return {
    x: evalKeyframedNumber(clip, 'x', localTimeSec, Number(tr.x) || 0),
    y: evalKeyframedNumber(clip, 'y', localTimeSec, Number(tr.y) || 0),
    scale: evalKeyframedNumber(clip, 'scale', localTimeSec, Number(tr.scale ?? 1)),
    rotation: evalKeyframedNumber(clip, 'rotation', localTimeSec, Number(tr.rotation) || 0),
    opacity: evalKeyframedNumber(clip, 'opacity', localTimeSec, Number(tr.opacity ?? 1)),
    anchorX: Number(tr.anchorX ?? 50),
    anchorY: Number(tr.anchorY ?? 50),
    cropTop: Number(tr.cropTop) || 0,
    cropRight: Number(tr.cropRight) || 0,
    cropBottom: Number(tr.cropBottom) || 0,
    cropLeft: Number(tr.cropLeft) || 0
  };
}

export function getClipEffectsAt(clip, localTimeSec) {
  const fx = clip.effects || {};
  return {
    blur: evalKeyframedNumber(clip, 'blur', localTimeSec, Number(fx.blur) || 0),
    motionBlur: Number(fx.motionBlur) || 0,
    brightness: Number(fx.brightness ?? 100),
    contrast: Number(fx.contrast ?? 100),
    saturate: Number(fx.saturate ?? 100),
    hueRotate: Number(fx.hueRotate) || 0,
    vignette: Number(fx.vignette) || 0,
    glow: Number(fx.glow) || 0,
    shake: Number(fx.shake) || 0,
    glitch: Number(fx.glitch) || 0,
    pixelate: Number(fx.pixelate) || 0,
    blendMode: fx.blendMode || 'normal',
    maskShape: fx.maskShape || 'none',
    maskFeather: Number(fx.maskFeather) || 0
  };
}

export function computeTransitionState(clip, localTimeSec) {
  const out = { opacityMul: 1, dx: 0, dy: 0, scaleMul: 1, extraBlur: 0, clipPath: '' };
  const tIn = clip.transitionIn;
  if (tIn && tIn.type && tIn.type !== 'none') {
    const dur = Math.max(0.05, Number(tIn.durationSec) || 0.5);
    if (localTimeSec < dur) {
      const p = EASING_CURVES.easeOut(Math.max(0, Math.min(1, localTimeSec / dur)));
      applyTransitionEffect(out, tIn.type, p, false);
    }
  }
  const tOut = clip.transitionOut;
  if (tOut && tOut.type && tOut.type !== 'none') {
    const dur = Math.max(0.05, Number(tOut.durationSec) || 0.5);
    const rem = clip.durationSec - localTimeSec;
    if (rem < dur) {
      const p = EASING_CURVES.easeOut(Math.max(0, Math.min(1, rem / dur)));
      applyTransitionEffect(out, tOut.type, p, true);
    }
  }
  return out;
}

function applyTransitionEffect(out, type, p, isOut) {
  const inv = 1 - p;
  if (type === 'crossfade' || type === 'dip_black') {
    out.opacityMul *= p;
  } else if (type === 'zoom_blur') {
    out.opacityMul *= Math.min(1, p * 1.4);
    out.scaleMul *= isOut ? (1 + inv * 0.65) : (1.55 - p * 0.55);
    out.extraBlur += inv * 14;
  } else if (type === 'whip_pan') {
    out.dx += (isOut ? -1 : 1) * inv * 680;
    out.extraBlur += inv * 16;
  } else if (type === 'slide_up') {
    out.dy += inv * 240;
    out.opacityMul *= p;
  } else if (type === 'wipe_left') {
    out.clipPath = `inset(0 ${Math.round(inv * 100)}% 0 0)`;
  } else if (type === 'glitch') {
    out.dx += Math.sin(inv * 45) * inv * 42;
    out.opacityMul *= p > 0.2 ? 1 : p * 5;
  }
}

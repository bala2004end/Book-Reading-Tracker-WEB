import { useEffect, useRef } from "react";

// Wing stations are measured from the breast to the tips. The wrists
// follow the shoulders with a delay so the wings flex on the upstroke.
function swallow(ctx, time, phase, yaw, bank) {
  const beat = time * 9 + phase;
  const strength = (0.5 + 0.5 * Math.sin(time * 1.65 + phase)) ** 2;
  const shoulder = 0.26 + 0.92 * strength * Math.sin(beat);
  const wrist = 0.12 + 1.18 * strength * Math.sin(beat - 0.65);
  const cos = Math.cos,
    sin = Math.sin;
  function point(x, y, z) {
    const depth = z * cos(yaw) - x * sin(yaw);
    const scale = 6 / (6 + depth);
    // Keep the bill-to-tail axis horizontal until the flight path rotates it.
    return [scale * (x * cos(yaw) + z * sin(yaw)), scale * (y - z * 0.38)];
  }
  function wing(side) {
    const a = shoulder + side * bank,
      b = wrist + side * bank;
    const joint = (x, y) => point(x, y - 0.48 * sin(a), side * 0.48 * cos(a));
    const tip = point(
      -0.48,
      -0.48 * sin(a) - 0.57 * sin(b),
      side * (0.48 * cos(a) + 0.57 * cos(b)),
    );
    ctx.beginPath();
    ctx.moveTo(...point(0.18, 0, 0));
    ctx.quadraticCurveTo(...joint(0.39, -0.14), ...tip);
    ctx.quadraticCurveTo(...joint(-0.08, 0.05), ...point(-0.21, 0.04, 0));
    ctx.fill();
  }
  ctx.fillStyle = "#42392b";
  wing(1);
  ctx.fillStyle = "#202e29";
  ctx.beginPath();
  ctx.moveTo(...point(0.68, 0, 0));
  ctx.lineTo(...point(0.48, -0.055, 0));
  ctx.quadraticCurveTo(...point(0.4, -0.18, 0), ...point(0.26, -0.1, 0));
  ctx.bezierCurveTo(
    ...point(0.23, -0.09, 0),
    ...point(0.13, -0.09, 0),
    ...point(-0.22, 0, 0),
  );
  for (const v of [
    [-0.72, 0, -0.21],
    [-0.4, 0.04, 0],
    [-0.72, 0, 0.21],
    [-0.2, 0.08, 0],
  ])
    ctx.lineTo(...point(...v));
  ctx.quadraticCurveTo(...point(0.22, 0.21, 0), ...point(0.48, 0.025, 0));
  ctx.fill();
  wing(-1);
}

export default function Sky() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame,
      last = 0,
      time = 0,
      width,
      height;
    // Horizontal offset, altitude, distance and individual wingbeat phase.
    const flock = [
      [-0.16, 0.39, 1.42, 3],
      [-0.09, 0.59, 1.14, 1],
      [0, 0.46, 1, 0],
    ];
    const period = 20;
    const speed = 1.5 / period;
    function paint() {
      ctx.clearRect(0, 0, width, height);
      for (let group = 0; group < 2; group++) {
        const travel = ((time / period + 0.435 + group * 0.5) % 1) * 1.5 - 0.1;
        for (const [offset, altitude, distance, phase] of flock) {
          const x = travel + offset;
          if (x < -0.09 || x > 1.09) continue;
          const arc = 5 * x + group * 3;
          const y =
            altitude + 0.07 * Math.sin(arc) + 0.012 * Math.sin(time + phase);
          // Aim along the tangent in screen pixels, including on narrow screens.
          const climb =
            0.35 * speed * Math.cos(arc) + 0.012 * Math.cos(time + phase);
          const depth = distance + 0.24 * group + 0.24 * Math.cos(arc);
          const size = Math.min(32, width * 0.035, height * 0.13) / depth;
          ctx.save();
          ctx.translate(width * x, height * y);
          ctx.rotate(Math.atan2(height * climb, width * speed));
          ctx.scale(size, size);
          ctx.globalAlpha = Math.min(1, 1.05 / depth);
          swallow(
            ctx,
            time,
            phase + group,
            0.43 + 0.08 * Math.cos(arc),
            0.13 * Math.sin(time + phase),
          );
          ctx.restore();
        }
      }
    }
    function tick(now) {
      if (now - last >= 32) {
        time += Math.min(0.08, (now - last) / 1000);
        last = now;
        paint();
      }
      frame = requestAnimationFrame(tick);
    }
    function resize() {
      const ratio = Math.min(devicePixelRatio, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint();
    }
    function start() {
      cancelAnimationFrame(frame);
      if (reduce.matches) {
        time = 0;
        paint();
      } else frame = requestAnimationFrame(tick);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    reduce.addEventListener("change", start);
    resize();
    start();
    return () => {
      observer.disconnect();
      reduce.removeEventListener("change", start);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
}

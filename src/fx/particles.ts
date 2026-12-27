// Bits of paper and heart that fly off the table. One canvas; it draws only while something is in the air.

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  size: number;
  life: number;
  age: number;
  colour: string;
  shape: 'paper' | 'dot' | 'heart';
}

export interface Particles {
  burst(x: number, y: number, count: number, colours: string[], shape: Bit['shape'], force?: number): void;
  stop(): void;
}

export function startParticles(canvas: HTMLCanvasElement, calm: boolean): Particles {
  const ctx = canvas.getContext('2d');
  let bits: Bit[] = [];
  let frame = 0;
  let last = 0;

  const draw = (t: number) => {
    const dt = Math.min(0.04, (t - last) / 1000);
    last = t;
    const scale = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    ctx!.setTransform(scale, 0, 0, scale, 0, 0);
    ctx!.clearRect(0, 0, w, h);
    bits = bits.filter((b) => (b.age += dt) < b.life && b.y < h + 40);
    for (const b of bits) {
      b.vy += 900 * dt;
      b.vx *= 1 - 1.4 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
      ctx!.save();
      ctx!.translate(b.x, b.y);
      ctx!.rotate(b.turn);
      ctx!.globalAlpha = Math.min(1, (1 - b.age / b.life) * 2.5);
      ctx!.fillStyle = b.colour;
      const s = b.size;
      ctx!.beginPath();
      if (b.shape === 'paper') {
        // The flip of the paper: its width breathes.
        const k = Math.abs(Math.cos(b.age * 9 + b.spin)) * 0.8 + 0.2;
        ctx!.rect(-s * k * 0.5, -s * 0.7, s * k, s * 1.4);
      } else if (b.shape === 'dot') {
        ctx!.arc(0, 0, s / 2, 0, Math.PI * 2);
      } else {
        ctx!.moveTo(0, s * 0.6);
        ctx!.bezierCurveTo(-s, -s * 0.1, -s * 0.5, -s * 0.8, 0, -s * 0.25);
        ctx!.bezierCurveTo(s * 0.5, -s * 0.8, s, -s * 0.1, 0, s * 0.6);
      }
      ctx!.fill();
      ctx!.restore();
    }
    frame = bits.length > 0 ? requestAnimationFrame(draw) : 0;
  };

  return {
    burst(x, y, count, colours, shape, force = 1) {
      if (!ctx || calm) return;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = (120 + Math.random() * 420) * force;
        bits.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 220 * force,
          turn: Math.random() * 6,
          spin: (Math.random() - 0.5) * 16,
          size: 6 + Math.random() * 9,
          life: 0.7 + Math.random() * 0.7,
          age: 0,
          colour: colours[i % colours.length],
          shape,
        });
      }
      if (bits.length > 400) bits = bits.slice(-400);
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      bits = [];
    },
  };
}

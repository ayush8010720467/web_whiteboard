import '@whiteboard/tokens/fonts.css';
import '@whiteboard/tokens/tokens.css';
import './landing.css';

// The editor lives on :5173 in dev, /app/ in production.
if (import.meta.env.DEV) {
  for (const link of document.querySelectorAll('[data-app-link]')) {
    (link as HTMLAnchorElement).href = 'http://localhost:5173/';
  }
}

// Hero doodle: a playful animated sketch drawn with the same rough aesthetic.
const canvas = document.getElementById('doodle') as HTMLCanvasElement | null;
const ctx = canvas?.getContext('2d');
if (canvas && ctx) {
  const strokes: [number, number][][] = [
    // sun
    Array.from({ length: 40 }, (_, i) => {
      const a = (i / 39) * Math.PI * 2;
      return [760 + 42 * Math.cos(a), 80 + 42 * Math.sin(a)] as [number, number];
    }),
    // hills
    Array.from({ length: 60 }, (_, i) => {
      const t = i / 59;
      return [40 + t * 500, 300 - Math.sin(t * Math.PI) * 130] as [number, number];
    }),
    Array.from({ length: 60 }, (_, i) => {
      const t = i / 59;
      return [320 + t * 540, 310 - Math.sin(t * Math.PI) * 180] as [number, number];
    }),
    // arrow between "ideas"
    Array.from({ length: 30 }, (_, i) => {
      const t = i / 29;
      return [150 + t * 250, 120 + Math.sin(t * 6) * 8] as [number, number];
    }),
  ];
  const colors = ['#f08c00', '#2f9e44', '#1971c2', '#e03131'];

  let stroke = 0;
  let point = 0;
  const tick = () => {
    const current = strokes[stroke];
    if (!current) return;
    const next = current[point + 1];
    const here = current[point];
    if (here && next) {
      ctx.strokeStyle = colors[stroke % colors.length] ?? '#1e1e1e';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(here[0], here[1]);
      ctx.lineTo(next[0], next[1]);
      ctx.stroke();
    }
    point += 1;
    if (point >= current.length - 1) {
      stroke += 1;
      point = 0;
    }
    if (stroke < strokes.length) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

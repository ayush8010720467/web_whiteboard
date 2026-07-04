import { createDiamond, createEllipse, createRectangle } from '@whiteboard/schema';
import { describe, expect, it } from 'vitest';
import { intersectRayWithShape } from './intersection';

describe('intersectRayWithShape', () => {
  it('ray from outside into a rectangle hits the near edge', () => {
    const rect = createRectangle({ x: 100, y: 100, width: 100, height: 100 });
    // Ray from far left toward the center (150,150).
    const hit = intersectRayWithShape(rect, [0, 150], [150, 150]);
    expect(hit).not.toBeNull();
    expect(hit?.[0]).toBeCloseTo(100);
    expect(hit?.[1]).toBeCloseTo(150);
  });

  it('ray into an ellipse hits its outline, not the bbox', () => {
    const ellipse = createEllipse({ x: 100, y: 100, width: 100, height: 100 });
    const hit = intersectRayWithShape(ellipse, [0, 150], [150, 150]);
    // Leftmost point of the circle is (100,150).
    expect(hit?.[0]).toBeCloseTo(100, 1);
    expect(hit?.[1]).toBeCloseTo(150, 1);
  });

  it('ray into a diamond hits the sloped edge', () => {
    const diamond = createDiamond({ x: 100, y: 100, width: 100, height: 100 });
    // From the top-left, toward center: crosses the NW edge between
    // top vertex (150,100) and left vertex (100,150).
    const hit = intersectRayWithShape(diamond, [100, 100], [150, 150]);
    expect(hit).not.toBeNull();
    if (!hit) throw new Error('no hit');
    // NW edge satisfies x + y = 250 (in scene coords).
    expect(hit[0] + hit[1]).toBeCloseTo(250, 1);
  });

  it('handles rotated rectangles in scene space', () => {
    const rect = {
      ...createRectangle({ x: 100, y: 100, width: 100, height: 100 }),
      angle: Math.PI / 4,
    };
    const hit = intersectRayWithShape(rect, [150, -100], [150, 150]);
    expect(hit).not.toBeNull();
    if (!hit) throw new Error('no hit');
    // Rotated 45°, the top corner sits at (150, 150 - 50√2).
    expect(hit[0]).toBeCloseTo(150, 1);
    expect(hit[1]).toBeCloseTo(150 - 50 * Math.SQRT2, 1);
  });

  it('returns null when the ray misses', () => {
    const rect = createRectangle({ x: 100, y: 100, width: 10, height: 10 });
    expect(intersectRayWithShape(rect, [0, 0], [0, 500])).toBeNull();
  });
});

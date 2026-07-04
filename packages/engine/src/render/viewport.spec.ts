import { describe, expect, it } from 'vitest';
import { Viewport } from './viewport';

describe('Viewport', () => {
  it('screen↔scene round-trips at any zoom/scroll', () => {
    const vp = new Viewport();
    vp.panBy(37, -12);
    vp.zoomAt([100, 100], 1.7);
    const screen: [number, number] = [123, 456];
    const back = vp.sceneToScreen(vp.screenToScene(screen));
    expect(back[0]).toBeCloseTo(screen[0]);
    expect(back[1]).toBeCloseTo(screen[1]);
  });

  it('identity viewport maps screen to scene 1:1', () => {
    const vp = new Viewport();
    expect(vp.screenToScene([50, 60])).toEqual([50, 60]);
  });

  it('zoomAt keeps the scene point under the cursor fixed', () => {
    const vp = new Viewport();
    vp.panBy(200, 100);
    const cursor: [number, number] = [400, 300];
    const sceneBefore = vp.screenToScene(cursor);
    vp.zoomAt(cursor, 2);
    const sceneAfter = vp.screenToScene(cursor);
    expect(sceneAfter[0]).toBeCloseTo(sceneBefore[0]);
    expect(sceneAfter[1]).toBeCloseTo(sceneBefore[1]);
  });

  it('clamps zoom to [0.1, 30]', () => {
    const vp = new Viewport();
    vp.zoomAt([0, 0], 0.001);
    expect(vp.zoom).toBe(0.1);
    vp.zoomAt([0, 0], 1e9);
    expect(vp.zoom).toBe(30);
  });

  it('setZoom anchors at the given point like zoomAt', () => {
    const vp = new Viewport();
    const anchor: [number, number] = [640, 360];
    const sceneBefore = vp.screenToScene(anchor);
    vp.setZoom(3.3, anchor);
    const sceneAfter = vp.screenToScene(anchor);
    expect(vp.zoom).toBeCloseTo(3.3);
    expect(sceneAfter[0]).toBeCloseTo(sceneBefore[0]);
    expect(sceneAfter[1]).toBeCloseTo(sceneBefore[1]);
  });

  it('panBy shifts the visible scene rect in scene units (zoom-corrected)', () => {
    const vp = new Viewport();
    vp.zoomAt([0, 0], 2);
    vp.panBy(100, 0); // 100 screen px right = 50 scene units
    const rect = vp.getVisibleSceneRect(800, 600);
    expect(rect.minX).toBeCloseTo(-50);
    expect(rect.maxX).toBeCloseTo(-50 + 800 / 2);
  });

  it('getVisibleSceneRect covers the screen size divided by zoom', () => {
    const vp = new Viewport();
    vp.zoomAt([0, 0], 4);
    const rect = vp.getVisibleSceneRect(800, 600);
    expect(rect.maxX - rect.minX).toBeCloseTo(200);
    expect(rect.maxY - rect.minY).toBeCloseTo(150);
  });

  it('notifies subscribers on change, not on no-ops', () => {
    const vp = new Viewport();
    let calls = 0;
    vp.onChange(() => {
      calls += 1;
    });
    vp.panBy(1, 1);
    vp.zoomAt([0, 0], 2);
    vp.panBy(0, 0); // no-op
    expect(calls).toBe(2);
  });
});

import type { BinaryFileData, Element } from '@whiteboard/schema';
import rough from 'roughjs';
import { chalkScatter, stampPositions } from '../render/brush';
import { freedrawOutline } from '../render/elementPainter';
import { roughOptions } from '../render/roughOptions';
import { fontString } from '../text/measure';
import { exportBoundsOf } from './raster';

/** Serialize elements to a standalone SVG string (same traversal as canvas). */
export function exportToSvg(
  elements: readonly Element[],
  files: ReadonlyMap<string, BinaryFileData>,
): string | null {
  const bounds = exportBoundsOf(elements);
  if (!bounds) return null;
  const generator = rough.generator();

  const parts: string[] = [];
  for (const element of elements) {
    const cx = element.x + element.width / 2;
    const cy = element.y + element.height / 2;
    const rotate =
      element.angle !== 0 ? ` rotate(${(element.angle * 180) / Math.PI} ${cx} ${cy})` : '';
    const group: string[] = [];

    switch (element.type) {
      case 'rectangle':
      case 'ellipse':
      case 'diamond':
      case 'line':
      case 'arrow': {
        const options = roughOptions(element);
        const drawables =
          element.type === 'rectangle'
            ? [generator.rectangle(element.x, element.y, element.width, element.height, options)]
            : element.type === 'ellipse'
              ? [generator.ellipse(cx, cy, element.width, element.height, options)]
              : element.type === 'diamond'
                ? [
                    generator.polygon(
                      [
                        [cx, element.y],
                        [element.x + element.width, cy],
                        [cx, element.y + element.height],
                        [element.x, cy],
                      ],
                      options,
                    ),
                  ]
                : [
                    generator.linearPath(
                      element.points.map(
                        (p) => [element.x + p[0], element.y + p[1]] as [number, number],
                      ),
                      options,
                    ),
                  ];
        for (const drawable of drawables) {
          for (const path of generator.toPaths(drawable)) {
            group.push(
              `<path d="${path.d}" stroke="${path.stroke}" stroke-width="${path.strokeWidth}" fill="${path.fill ?? 'none'}"/>`,
            );
          }
        }
        break;
      }
      case 'freedraw': {
        // Painting brushes approximate as stamped circles / stroked paths.
        if (element.brush === 'marker') {
          const d = `M${element.points.map((p) => `${(element.x + p[0]).toFixed(2)} ${(element.y + p[1]).toFixed(2)}`).join('L')}`;
          group.push(
            `<path d="${d}" stroke="${element.strokeColor}" stroke-width="${element.strokeWidth * 4}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
          );
          break;
        }
        if (element.brush === 'airbrush' || element.brush === 'chalk') {
          const size = element.strokeWidth * 2;
          const stamps = stampPositions(
            element.points.map((p) => [element.x + p[0], element.y + p[1]] as [number, number]),
            Math.max(2, size * 0.5),
            element.pressures,
          );
          for (const [i, stamp] of stamps.entries()) {
            if (element.brush === 'airbrush') {
              group.push(
                `<circle cx="${stamp.point[0].toFixed(2)}" cy="${stamp.point[1].toFixed(2)}" r="${(size * 0.9).toFixed(2)}" fill="${element.strokeColor}" opacity="0.09"/>`,
              );
            } else {
              for (const dab of chalkScatter(stamp.point, size, 6, element.seed + i * 7919)) {
                group.push(
                  `<circle cx="${dab.point[0].toFixed(2)}" cy="${dab.point[1].toFixed(2)}" r="${dab.radius.toFixed(2)}" fill="${element.strokeColor}" opacity="${dab.alpha.toFixed(2)}"/>`,
                );
              }
            }
          }
          break;
        }
        // Interior fill first (painting support), ink outline on top.
        if (element.backgroundColor !== 'transparent' && element.points.length > 2) {
          const d = `M${element.points.map((p) => `${(element.x + p[0]).toFixed(2)} ${(element.y + p[1]).toFixed(2)}`).join('L')}Z`;
          group.push(`<path d="${d}" fill="${element.backgroundColor}"/>`);
        }
        const outline = freedrawOutline(element);
        if (outline.length > 0) {
          const d = `M${outline.map((p) => `${(element.x + (p[0] ?? 0)).toFixed(2)} ${(element.y + (p[1] ?? 0)).toFixed(2)}`).join('L')}Z`;
          group.push(`<path d="${d}" fill="${element.strokeColor}"/>`);
        }
        break;
      }
      case 'text': {
        const lineStep = element.fontSize * element.lineHeight;
        const anchor =
          element.textAlign === 'center'
            ? 'middle'
            : element.textAlign === 'right'
              ? 'end'
              : 'start';
        const anchorX =
          element.textAlign === 'center'
            ? element.x + element.width / 2
            : element.textAlign === 'right'
              ? element.x + element.width
              : element.x;
        element.text.split('\n').forEach((line, i) => {
          group.push(
            `<text x="${anchorX}" y="${element.y + i * lineStep + element.fontSize}" font="${fontString(element.fontSize, element.fontFamily)}" font-size="${element.fontSize}" fill="${element.strokeColor}" text-anchor="${anchor}">${escapeXml(line)}</text>`,
          );
        });
        break;
      }
      case 'image': {
        const file = files.get(element.fileId);
        if (file) {
          group.push(
            `<image x="${element.x}" y="${element.y}" width="${element.width}" height="${element.height}" href="${file.dataURL}"/>`,
          );
        }
        break;
      }
      case 'paintlayer': {
        if (element.hidden || !element.fileId) break;
        const file = files.get(element.fileId);
        if (file) {
          group.push(
            `<image x="${element.x}" y="${element.y}" width="${element.width}" height="${element.height}" href="${file.dataURL}"/>`,
          );
        }
        break;
      }
      case 'frame': {
        group.push(
          `<rect x="${element.x}" y="${element.y}" width="${element.width}" height="${element.height}" stroke="rgba(128,128,128,0.7)" fill="none"/>`,
        );
        break;
      }
    }
    if (group.length > 0) {
      parts.push(
        `<g opacity="${element.opacity / 100}"${rotate ? ` transform="${rotate.trim()}"` : ''}>${group.join('')}</g>`,
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}" width="${bounds.width}" height="${bounds.height}">${parts.join('')}</svg>`;
}

function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

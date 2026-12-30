import React, { useEffect, useState } from 'react';

interface ParsedSvgPath {
  d: string;
  fill?: string;
  fillRule?: 'nonzero' | 'evenodd';
  clipRule?: 'nonzero' | 'evenodd';
}

interface ParsedSvgLogo {
  vbX: number;
  vbY: number;
  vbW: number;
  vbH: number;
  paths: ParsedSvgPath[];
}

const svgCache = new Map<string, ParsedSvgLogo>();
const pendingFetches = new Map<string, Promise<ParsedSvgLogo | null>>();

function parseSvgText(raw: string): ParsedSvgLogo | null {
  if (typeof DOMParser === 'undefined') return null;
  try {
    const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
    const svg = doc.querySelector('svg');
    if (!svg) return null;

    const vbAttr = svg.getAttribute('viewBox');
    let vbX = 0;
    let vbY = 0;
    let vbW = 100;
    let vbH = 100;
    if (vbAttr) {
      const nums = vbAttr
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (nums.length === 4 && nums.every((n) => Number.isFinite(n)) && nums[2] > 0 && nums[3] > 0) {
        [vbX, vbY, vbW, vbH] = nums;
      }
    } else {
      const w = parseFloat(svg.getAttribute('width') || '100');
      const h = parseFloat(svg.getAttribute('height') || '100');
      if (w > 0 && h > 0) {
        vbW = w;
        vbH = h;
      }
    }

    const pathNodes = Array.from(svg.querySelectorAll('path'));
    const paths: ParsedSvgPath[] = [];
    for (const node of pathNodes) {
      const d = node.getAttribute('d');
      if (!d) continue;
      const fillRuleAttr = node.getAttribute('fill-rule');
      const clipRuleAttr = node.getAttribute('clip-rule');
      paths.push({
        d,
        fill: node.getAttribute('fill') || undefined,
        fillRule: fillRuleAttr === 'evenodd' || fillRuleAttr === 'nonzero' ? fillRuleAttr : undefined,
        clipRule: clipRuleAttr === 'evenodd' || clipRuleAttr === 'nonzero' ? clipRuleAttr : undefined,
      });
    }

    if (paths.length === 0) return null;
    return { vbX, vbY, vbW, vbH, paths };
  } catch {
    return null;
  }
}

function loadSvgLogo(src: string): Promise<ParsedSvgLogo | null> {
  const cached = svgCache.get(src);
  if (cached) return Promise.resolve(cached);

  const pending = pendingFetches.get(src);
  if (pending) return pending;

  const p = fetch(src)
    .then((res) => (res.ok ? res.text() : Promise.reject(new Error('SVG fetch failed'))))
    .then((text) => {
      const parsed = parseSvgText(text);
      if (parsed) svgCache.set(src, parsed);
      pendingFetches.delete(src);
      return parsed;
    })
    .catch(() => {
      pendingFetches.delete(src);
      return null;
    });

  pendingFetches.set(src, p);
  return p;
}

interface OperatorLogoProps {
  src: string;
  alt: string;
  /** Draws a crisp vector-sharp silhouette outline around the SVG paths */
  outline?: boolean;
  /** Target outer border thickness in CSS pixels (default 0.65px) */
  outlinePx?: number;
  /** Solid outline color (default pure white #FFFFFF) */
  outlineColor?: string;
  /** Rendered target height in CSS pixels used to normalize padding (default 24px for h-6) */
  heightPx?: number;
  className?: string;
}

export default function OperatorLogo({
  src,
  alt,
  outline = false,
  outlinePx = 0.65,
  outlineColor = '#FFFFFF',
  heightPx = 24,
  className = '',
}: OperatorLogoProps) {
  const [parsed, setParsed] = useState<ParsedSvgLogo | null>(() => svgCache.get(src) || null);

  useEffect(() => {
    let active = true;
    const hit = svgCache.get(src);
    if (hit) {
      setParsed(hit);
      return;
    }
    loadSvgLogo(src).then((data) => {
      if (active && data) setParsed(data);
    });
    return () => {
      active = false;
    };
  }, [src]);

  // Pure inline vector SVG with non-scaling-stroke renders a razor-sharp pixel-accurate border at any DPI.
  if (parsed) {
    // Stroke is centered on path edge, so 2 * outlinePx yields outlinePx visible strictly outside the fill.
    const strokeCssPx = Math.max(0.75, outlinePx * 2);
    const unitsPerPx = parsed.vbH / Math.max(1, heightPx);
    const pad = outline ? Math.ceil(unitsPerPx * (outlinePx + 1)) : 0;
    const viewBox = `${parsed.vbX - pad} ${parsed.vbY - pad} ${parsed.vbW + pad * 2} ${parsed.vbH + pad * 2}`;

    return (
      <svg
        role="img"
        aria-label={alt}
        data-preserve-colors="true"
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        shapeRendering="geometricPrecision"
        className={`overflow-visible ${className}`}
      >
        {outline && (
          <g aria-hidden="true">
            {parsed.paths.map((p, idx) => (
              <path
                key={`ol-${idx}`}
                d={p.d}
                fill="none"
                fillRule={p.fillRule}
                clipRule={p.clipRule}
                stroke={outlineColor}
                strokeOpacity={1}
                strokeWidth={strokeCssPx}
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </g>
        )}
        <g>
          {parsed.paths.map((p, idx) => (
            <path
              key={`fg-${idx}`}
              d={p.d}
              fill={p.fill || 'currentColor'}
              fillRule={p.fillRule}
              clipRule={p.clipRule}
            />
          ))}
        </g>
      </svg>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="eager"
      decoding="sync"
      className={className}
    />
  );
}

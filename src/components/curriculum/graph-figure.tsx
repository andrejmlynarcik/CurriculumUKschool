import type {
  BarChart,
  CoordinateGraph,
  Graph,
} from "@/modules/curriculum/graph";

/**
 * Draws a curriculum graph as SVG. Everything comes from validated data
 * (graph.ts) and is placed as React attributes and text, never as
 * markup. Screen readers get the graph's description instead of the
 * drawing.
 */
export function GraphFigure({ graph }: { graph: Graph }) {
  return (
    <figure className="my-2 w-full max-w-md">
      {graph.kind === "coordinate" ? (
        <CoordinateSvg graph={graph} />
      ) : (
        <BarSvg chart={graph} />
      )}
    </figure>
  );
}

const size = 360;
const margin = { left: 44, right: 16, top: 16, bottom: 40 };
const plotWidth = size - margin.left - margin.right;
const plotHeight = size - margin.top - margin.bottom;

function ticks(min: number, max: number, step: number): number[] {
  const values: number[] = [];
  const count = Math.round((max - min) / step);
  for (let i = 0; i <= count; i++) {
    values.push(Number((min + i * step).toFixed(6)));
  }
  return values;
}

/** Fewer labels when ticks are crowded, so numbers never overlap. */
function labelEvery(count: number): number {
  return count > 26 ? 4 : count > 13 ? 2 : 1;
}

const format = (value: number) =>
  Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));

function CoordinateSvg({ graph }: { graph: CoordinateGraph }) {
  const { x, y } = graph;
  const sx = (value: number) =>
    margin.left + ((value - x.min) / (x.max - x.min)) * plotWidth;
  const sy = (value: number) =>
    margin.top + plotHeight - ((value - y.min) / (y.max - y.min)) * plotHeight;
  const xTicks = ticks(x.min, x.max, x.step);
  const yTicks = ticks(y.min, y.max, y.step);
  const xEvery = labelEvery(xTicks.length);
  const yEvery = labelEvery(yTicks.length);
  // Axes sit at 0 when 0 is in range, otherwise along the edge.
  const xAxisAt = sy(y.min <= 0 && y.max >= 0 ? 0 : y.min);
  const yAxisAt = sx(x.min <= 0 && x.max >= 0 ? 0 : x.min);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={graph.description}
      className="h-auto w-full text-slate-900"
    >
      <g className="text-slate-200" stroke="currentColor" strokeWidth={1}>
        {xTicks.map((value) => (
          <line
            key={`gx${value}`}
            x1={sx(value)}
            x2={sx(value)}
            y1={margin.top}
            y2={margin.top + plotHeight}
          />
        ))}
        {yTicks.map((value) => (
          <line
            key={`gy${value}`}
            x1={margin.left}
            x2={margin.left + plotWidth}
            y1={sy(value)}
            y2={sy(value)}
          />
        ))}
      </g>
      <g stroke="currentColor" strokeWidth={1.5}>
        <line
          x1={margin.left}
          x2={margin.left + plotWidth}
          y1={xAxisAt}
          y2={xAxisAt}
        />
        <line
          x1={yAxisAt}
          x2={yAxisAt}
          y1={margin.top}
          y2={margin.top + plotHeight}
        />
      </g>
      <g
        fontSize={11}
        fill="currentColor"
        stroke="white"
        strokeWidth={4}
        strokeLinejoin="round"
        paintOrder="stroke"
        aria-hidden="true"
      >
        {xTicks.map((value, index) =>
          index % xEvery === 0 ? (
            <text
              key={`lx${value}`}
              x={sx(value)}
              y={xAxisAt + 14}
              textAnchor="middle"
            >
              {format(value)}
            </text>
          ) : null,
        )}
        {yTicks.map((value, index) =>
          index % yEvery === 0 && value !== 0 ? (
            <text
              key={`ly${value}`}
              x={yAxisAt - 5}
              y={sy(value) + 4}
              textAnchor="end"
            >
              {format(value)}
            </text>
          ) : null,
        )}
        {x.label ? (
          <text
            x={margin.left + plotWidth / 2}
            y={size - 6}
            textAnchor="middle"
          >
            {x.label}
          </text>
        ) : null}
        {y.label ? (
          <text
            x={12}
            y={margin.top + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 12 ${margin.top + plotHeight / 2})`}
          >
            {y.label}
          </text>
        ) : null}
      </g>
      <g className="text-blue-700" stroke="currentColor" fill="none">
        {graph.lines.map((line, index) => (
          <polyline
            key={index}
            strokeWidth={2.5}
            points={line.points
              .map((point) => `${sx(point.x)},${sy(point.y)}`)
              .join(" ")}
          />
        ))}
      </g>
      {/* A white outline keeps labels readable where they cross lines. */}
      <g
        fontSize={12}
        fill="currentColor"
        stroke="white"
        strokeWidth={4}
        strokeLinejoin="round"
        paintOrder="stroke"
        aria-hidden="true"
      >
        {graph.lines.map((line, index) => {
          const last = line.points[line.points.length - 1];
          return line.label && last ? (
            <text
              key={index}
              x={Math.min(sx(last.x) + 4, size - margin.right)}
              y={Math.max(sy(last.y) - 6, margin.top + 10)}
              textAnchor="end"
              className="text-blue-800"
            >
              {line.label}
            </text>
          ) : null;
        })}
      </g>
      <g className="text-rose-700" fill="currentColor">
        {graph.points.map((point, index) => (
          <g key={index}>
            <circle cx={sx(point.x)} cy={sy(point.y)} r={4} />
            {point.label ? (
              <text
                x={sx(point.x) + 7}
                y={sy(point.y) - 7}
                fontSize={12}
                stroke="white"
                strokeWidth={4}
                strokeLinejoin="round"
                paintOrder="stroke"
                aria-hidden="true"
              >
                {point.label}
              </text>
            ) : null}
          </g>
        ))}
      </g>
    </svg>
  );
}

function BarSvg({ chart }: { chart: BarChart }) {
  const { y } = chart;
  const sy = (value: number) =>
    margin.top + plotHeight - ((value - y.min) / (y.max - y.min)) * plotHeight;
  const yTicks = ticks(y.min, y.max, y.step);
  const yEvery = labelEvery(yTicks.length);
  const slot = plotWidth / chart.bars.length;
  const barWidth = slot * 0.6;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={chart.description}
      className="h-auto w-full text-slate-900"
    >
      <g className="text-slate-200" stroke="currentColor" strokeWidth={1}>
        {yTicks.map((value) => (
          <line
            key={value}
            x1={margin.left}
            x2={margin.left + plotWidth}
            y1={sy(value)}
            y2={sy(value)}
          />
        ))}
      </g>
      <g className="text-blue-700" fill="currentColor">
        {chart.bars.map((bar, index) => (
          <rect
            key={index}
            x={margin.left + index * slot + (slot - barWidth) / 2}
            y={sy(bar.value)}
            width={barWidth}
            height={margin.top + plotHeight - sy(bar.value)}
          />
        ))}
      </g>
      <g stroke="currentColor" strokeWidth={1.5}>
        <line
          x1={margin.left}
          x2={margin.left + plotWidth}
          y1={margin.top + plotHeight}
          y2={margin.top + plotHeight}
        />
        <line
          x1={margin.left}
          x2={margin.left}
          y1={margin.top}
          y2={margin.top + plotHeight}
        />
      </g>
      <g
        fontSize={11}
        fill="currentColor"
        stroke="white"
        strokeWidth={4}
        strokeLinejoin="round"
        paintOrder="stroke"
        aria-hidden="true"
      >
        {yTicks.map((value, index) =>
          index % yEvery === 0 ? (
            <text
              key={value}
              x={margin.left - 5}
              y={sy(value) + 4}
              textAnchor="end"
            >
              {format(value)}
            </text>
          ) : null,
        )}
        {chart.bars.map((bar, index) => (
          <text
            key={index}
            x={margin.left + index * slot + slot / 2}
            y={margin.top + plotHeight + 14}
            textAnchor="middle"
          >
            {bar.label}
          </text>
        ))}
        {chart.categoryLabel ? (
          <text
            x={margin.left + plotWidth / 2}
            y={size - 6}
            textAnchor="middle"
          >
            {chart.categoryLabel}
          </text>
        ) : null}
        {y.label ? (
          <text
            x={12}
            y={margin.top + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 12 ${margin.top + plotHeight / 2})`}
          >
            {y.label}
          </text>
        ) : null}
      </g>
    </svg>
  );
}

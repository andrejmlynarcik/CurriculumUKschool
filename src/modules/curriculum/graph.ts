import { z } from "zod";

/**
 * Graphs for lessons and questions (docs/CURRICULUM_FORMAT.md, "Graphs").
 * Content describes a graph as data; the app draws it as SVG. No SVG,
 * HTML or URL ever comes from a content file.
 *
 * Every graph needs a `description`: what a screen-reader user hears
 * instead of the picture. It must give the information the picture
 * gives, without giving away an answer.
 */

const maxTicks = 40;
const text = (max: number) => z.string().trim().min(1).max(max);
const finite = z.number().finite();

const axisSchema = z
  .strictObject({
    min: finite,
    max: finite,
    /** Distance between grid lines and numbered ticks. */
    step: finite.positive(),
    label: text(40).optional(),
  })
  .refine((axis) => axis.max > axis.min, {
    message: "max must be greater than min",
  })
  .refine((axis) => (axis.max - axis.min) / axis.step <= maxTicks, {
    message: `must have at most ${maxTicks} steps from min to max`,
  });

const pointSchema = z.tuple([finite, finite]);

const coordinateGraphSchema = z
  .strictObject({
    kind: z.literal("coordinate"),
    description: text(400),
    x: axisSchema,
    y: axisSchema,
    /** Straight segments joining the points in order. */
    lines: z
      .array(
        z.strictObject({
          points: z.array(pointSchema).min(2).max(20),
          label: text(24).optional(),
        }),
      )
      .max(4)
      .default([]),
    /** Marked points, such as plotted coordinates or scatter data. */
    points: z
      .array(
        z.strictObject({
          at: pointSchema,
          label: text(12).optional(),
        }),
      )
      .max(60)
      .default([]),
  })
  .superRefine((graph, context) => {
    const inside = ([px, py]: [number, number]) =>
      px >= graph.x.min &&
      px <= graph.x.max &&
      py >= graph.y.min &&
      py <= graph.y.max;
    graph.lines.forEach((line, lineIndex) =>
      line.points.forEach((point, index) => {
        if (!inside(point)) {
          context.addIssue({
            code: "custom",
            path: ["lines", lineIndex, "points", index],
            message: "must be inside the axes",
          });
        }
      }),
    );
    graph.points.forEach((point, index) => {
      if (!inside(point.at)) {
        context.addIssue({
          code: "custom",
          path: ["points", index, "at"],
          message: "must be inside the axes",
        });
      }
    });
    if (graph.lines.length === 0 && graph.points.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["lines"],
        message: "a graph needs at least one line or point",
      });
    }
  });

const barChartSchema = z
  .strictObject({
    kind: z.literal("bar"),
    description: text(400),
    /** The axis under the bars, naming what each bar counts. */
    categoryLabel: text(40).optional(),
    y: axisSchema,
    bars: z
      .array(z.strictObject({ label: text(16), value: finite.min(0) }))
      .min(1)
      .max(12),
  })
  .superRefine((chart, context) => {
    if (chart.y.min !== 0) {
      context.addIssue({
        code: "custom",
        path: ["y", "min"],
        message: "a bar chart's axis must start at 0",
      });
    }
    chart.bars.forEach((bar, index) => {
      if (bar.value > chart.y.max) {
        context.addIssue({
          code: "custom",
          path: ["bars", index, "value"],
          message: "must not be above the axis maximum",
        });
      }
    });
  });

export const graphSchema = z.discriminatedUnion("kind", [
  coordinateGraphSchema,
  barChartSchema,
]);

export type Graph = z.infer<typeof graphSchema>;
export type CoordinateGraph = Extract<Graph, { kind: "coordinate" }>;
export type BarChart = Extract<Graph, { kind: "bar" }>;

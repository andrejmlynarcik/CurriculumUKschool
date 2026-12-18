import { GraphFigure } from "@/components/curriculum/graph-figure";
import type { Inline, LessonBlock } from "@/modules/curriculum/lesson-markdown";

/**
 * Renders a parsed lesson. Content is only ever placed as React text,
 * never as HTML, so nothing in a lesson file can inject markup.
 */
export function LessonBody({ blocks }: { blocks: readonly LessonBlock[] }) {
  return (
    <div className="flex flex-col gap-4 text-lg leading-relaxed">
      {blocks.map((block, index) => (
        <Block key={index} block={block} />
      ))}
    </div>
  );
}

function Block({ block }: { block: LessonBlock }) {
  switch (block.type) {
    case "heading": {
      const Heading = block.level === 2 ? "h2" : "h3";
      return (
        <Heading
          className={
            block.level === 2
              ? "mt-4 text-2xl font-bold"
              : "mt-2 text-xl font-semibold"
          }
        >
          <Inlines content={block.content} />
        </Heading>
      );
    }
    case "paragraph":
      return (
        <p>
          <Inlines content={block.content} />
        </p>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List
          className={`flex flex-col gap-2 pl-6 ${block.ordered ? "list-decimal" : "list-disc"}`}
        >
          {block.items.map((item, index) => (
            <li key={index}>
              <Inlines content={item} />
            </li>
          ))}
        </List>
      );
    }
    case "table":
      return (
        <div className="overflow-x-auto">
          <table className="border-collapse text-left">
            <thead>
              <tr>
                {block.header.map((cell, index) => (
                  <th
                    key={index}
                    scope="col"
                    className="border border-slate-300 bg-slate-100 px-3 py-2"
                  >
                    <Inlines content={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, index) => (
                    <td
                      key={index}
                      className="border border-slate-300 px-3 py-2"
                    >
                      <Inlines content={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "graph":
      return <GraphFigure graph={block.graph} />;
  }
}

function Inlines({ content }: { content: readonly Inline[] }) {
  return content.map((part, index) => {
    switch (part.type) {
      case "strong":
        return <strong key={index}>{part.text}</strong>;
      case "code":
        return (
          <code
            key={index}
            className="rounded bg-slate-100 px-1.5 py-0.5 font-mono whitespace-nowrap text-[0.95em] text-slate-900"
          >
            {part.text}
          </code>
        );
      default:
        return part.text;
    }
  });
}

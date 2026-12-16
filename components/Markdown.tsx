"use client";

import { Fragment, type ReactNode } from "react";

/**
 * Small, dependency-free markdown renderer.
 * Supports exactly what the REPAIRNET contract emits: headings, bold/italic,
 * inline code, fenced blocks, lists, tables, quotes, rules and http(s) links.
 * Everything is rendered as React nodes — no dangerouslySetInnerHTML.
 */

type Block =
  | { type: "h"; level: 1 | 2 | 3; text: string }
  | { type: "p"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[]; start: number }
  | { type: "code"; text: string }
  | { type: "quote"; lines: string[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "hr" };

const isTableSeparator = (line: string) =>
  /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line) && line.includes("-");

const isTableRow = (line: string) => line.trim().startsWith("|");

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

const LIST_RE = /^\s*([-*+]|\d+[.)])\s+(.*)$/;

export function parse(text: string): Block[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    // fenced code
    if (/^\s*```/.test(line)) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++]);
      i++; // closing fence
      blocks.push({ type: "code", text: body.join("\n") });
      continue;
    }

    // heading
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = Math.min(3, heading[1].length) as 1 | 2 | 3;
      blocks.push({ type: "h", level, text: heading[2].trim() });
      i++;
      continue;
    }

    // horizontal rule
    if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // table
    if (isTableRow(line) && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const head = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitRow(lines[i++]));
      }
      blocks.push({ type: "table", head, rows });
      continue;
    }

    // blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoted.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", lines: quoted });
      continue;
    }

    // lists
    const listMatch = line.match(LIST_RE);
    if (listMatch) {
      const ordered = /\d/.test(listMatch[1]);
      const items: string[] = [];
      const start = ordered ? parseInt(listMatch[1], 10) || 1 : 1;

      while (i < lines.length) {
        const m = lines[i].match(LIST_RE);
        if (!m) break;
        if (/\d/.test(m[1]) !== ordered) break;
        items.push(m[2]);
        i++;
      }
      blocks.push(ordered ? { type: "ol", items, start } : { type: "ul", items });
      continue;
    }

    // paragraph — consume until a blank line or a new block.
    // Line breaks are preserved: the assistant contract puts one field per
    // line ("Device: ...", "Symptom: ..."), which must not run together.
    const para: string[] = [];
    while (i < lines.length) {
      const l = lines[i];
      if (
        !l.trim() ||
        /^\s*```/.test(l) ||
        /^#{1,4}\s/.test(l) ||
        /^\s*>\s?/.test(l) ||
        LIST_RE.test(l) ||
        (isTableRow(l) && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      para.push(l.trim());
      i++;
    }
    blocks.push({ type: "p", lines: para });
  }

  return blocks;
}

const INLINE_RE =
  /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*[^*\n]+\*|_[^_\n]+_)/g;

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  INLINE_RE.lastIndex = 0;

  while ((match = INLINE_RE.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyBase}-${match.index}`;

    if (token.startsWith("**") || token.startsWith("__")) {
      out.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      out.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("[")) {
      const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (link) {
        out.push(
          <a key={key} href={link[2]} target="_blank" rel="noopener noreferrer nofollow">
            {link[1]}
          </a>,
        );
      } else {
        out.push(token);
      }
    } else {
      out.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    last = match.index + token.length;
  }

  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function Markdown({ text }: { text: string }) {
  const blocks = parse(text);

  return (
    <div className="md">
      {blocks.map((block, idx) => {
        const key = `b${idx}`;
        switch (block.type) {
          case "h": {
            const Tag = block.level === 3 ? "h3" : "h2";
            return <Tag key={key}>{inline(block.text, key)}</Tag>;
          }
          case "p":
            return (
              <p key={key}>
                {block.lines.map((line, j) => (
                  <Fragment key={`${key}-${j}`}>
                    {j > 0 && <br />}
                    {inline(line, `${key}-${j}`)}
                  </Fragment>
                ))}
              </p>
            );
          case "ul":
            return (
              <ul key={key}>
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>{inline(item, `${key}-${j}`)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={key} start={block.start}>
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>{inline(item, `${key}-${j}`)}</li>
                ))}
              </ol>
            );
          case "code":
            return (
              <pre key={key}>
                <code>{block.text}</code>
              </pre>
            );
          case "quote":
            return (
              <blockquote key={key}>
                {block.lines.map((l, j) => (
                  <p key={`${key}-${j}`}>{inline(l, `${key}-${j}`)}</p>
                ))}
              </blockquote>
            );
          case "table":
            return (
              <table key={key}>
                <thead>
                  <tr>
                    {block.head.map((cell, j) => (
                      <th key={`${key}-h${j}`}>{inline(cell, `${key}-h${j}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, r) => (
                    <tr key={`${key}-r${r}`}>
                      {row.map((cell, c) => (
                        <td key={`${key}-r${r}c${c}`}>{inline(cell, `${key}-r${r}c${c}`)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          case "hr":
            return <hr key={key} />;
          default:
            return <Fragment key={key} />;
        }
      })}
    </div>
  );
}

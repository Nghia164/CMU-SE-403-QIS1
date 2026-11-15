import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactNode } from 'react';

/** Trình hiển thị Markdown tối giản cho văn bản pháp lý: tiêu đề, danh sách, đoạn, trích dẫn, **đậm**, liên kết. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={k++}>{m[1]}</strong>);
    else {
      const href = m[3].replace(/^\.\//, '').replace(/\.md$/i, '');
      const internal = /^(TERMS-OF-SERVICE|PRIVACY-POLICY)$/i.test(href);
      const to = internal ? (/TERMS/i.test(href) ? '/terms' : '/privacy') : m[3];
      out.push(
        <a key={k++} href={to}>
          {m[2]}
        </a>,
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function LegalDoc({ file }: { file: 'terms.md' | 'privacy.md' }) {
  const src = readFileSync(join(process.cwd(), 'content', file), 'utf8').replace(/\r\n/g, '\n');
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={blocks.length}>
          {list.map((t, i) => (
            <li key={i}>{inline(t)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of src.split('\n')) {
    const line = raw.trimEnd();
    if (/^\s*[-*] /.test(line)) {
      list.push(line.replace(/^\s*[-*] /, ''));
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const h = /^(#{1,3}) (.*)$/.exec(line);
    if (h) {
      const Tag = `h${h[1].length}` as 'h1' | 'h2' | 'h3';
      blocks.push(<Tag key={blocks.length}>{inline(h[2])}</Tag>);
    } else if (line.startsWith('>')) {
      blocks.push(
        <blockquote key={blocks.length} className="notice">
          {inline(line.replace(/^>\s?/, ''))}
        </blockquote>,
      );
    } else blocks.push(<p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <article className="container container--narrow legal">{blocks}</article>;
}

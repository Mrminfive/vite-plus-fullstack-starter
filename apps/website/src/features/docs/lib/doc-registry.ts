export interface DocEntry {
  slug: string;
  title: string;
  description: string;
  order: number;
  content: string;
}

const rawDocModules = import.meta.glob<string>('../../../../content/docs/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/**
 * 解析轻量 YAML Frontmatter（title / description / order）并分离 Markdown 正文。
 */
function parseFrontmatter(raw: string): {
  meta: Record<string, string>;
  body: string;
} {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!match) {
    return { meta: {}, body: raw.trim() };
  }

  const meta: Record<string, string> = {};
  for (const line of (match[1] ?? '').split(/\r?\n/)) {
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) {
      continue;
    }
    const key = line.slice(0, colonIndex).trim();
    const value = line.slice(colonIndex + 1).trim();
    if (key) {
      meta[key] = value;
    }
  }

  return { meta, body: (match[2] ?? '').trim() };
}

function toSlug(filePath: string): string {
  const fileName = filePath.split('/').pop() ?? filePath;
  return fileName.replace(/\.md$/, '').replace(/^\d+-/, '');
}

export const allDocs: readonly DocEntry[] = Object.entries(rawDocModules)
  .map(([filePath, raw]) => {
    const slug = toSlug(filePath);
    const { meta, body } = parseFrontmatter(raw);
    const parsedOrder = Number.parseInt(meta.order ?? '999', 10);
    return {
      slug,
      title: meta.title ?? slug,
      description: meta.description ?? '',
      order: Number.isNaN(parsedOrder) ? 999 : parsedOrder,
      content: body,
    };
  })
  .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));

export function getDefaultDoc(): DocEntry | undefined {
  return allDocs[0];
}

export function getDocBySlug(slug: string): DocEntry | undefined {
  return allDocs.find((doc) => doc.slug === slug);
}

export function getAdjacentDocs(slug: string): {
  prev: DocEntry | undefined;
  next: DocEntry | undefined;
} {
  const index = allDocs.findIndex((doc) => doc.slug === slug);
  if (index === -1) {
    return { prev: undefined, next: undefined };
  }
  return {
    prev: index > 0 ? allDocs[index - 1] : undefined,
    next: index < allDocs.length - 1 ? allDocs[index + 1] : undefined,
  };
}

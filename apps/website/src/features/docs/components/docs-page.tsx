import { ArrowLeft, ArrowRight } from 'lucide-react';
import Markdown from 'react-markdown';
import { Link, NavLink, useParams } from 'react-router';
import remarkGfm from 'remark-gfm';
import { allDocs, getAdjacentDocs, getDefaultDoc, getDocBySlug } from '../lib/doc-registry';

export function DocsPage() {
  const { slug } = useParams();
  const activeDoc = slug ? getDocBySlug(slug) : getDefaultDoc();
  const adjacent = activeDoc
    ? getAdjacentDocs(activeDoc.slug)
    : { prev: undefined, next: undefined };

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-[220px_minmax(0,1fr)]">
      <aside aria-label="文档目录" className="md:sticky md:top-24 md:self-start">
        <p className="mb-3 text-xs font-semibold tracking-wider text-ink-muted uppercase">
          官方文档
        </p>
        <ul className="space-y-1">
          {allDocs.map((doc) => (
            <li key={doc.slug}>
              <NavLink
                to={`/docs/${doc.slug}`}
                className={({ isActive }) => {
                  const active = isActive || (!slug && activeDoc?.slug === doc.slug);
                  return `block rounded-md px-3 py-2 text-sm transition-colors ${
                    active
                      ? 'bg-brand font-medium text-brand-fg'
                      : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                  }`;
                }}
              >
                {doc.title}
              </NavLink>
            </li>
          ))}
        </ul>
      </aside>

      <div className="min-w-0">
        {activeDoc ? (
          <>
            {activeDoc.description && (
              <p className="mb-2 text-sm text-ink-muted">{activeDoc.description}</p>
            )}
            <article className="doc-prose">
              <Markdown remarkPlugins={[remarkGfm]}>{activeDoc.content}</Markdown>
            </article>

            <nav
              aria-label="文档翻页"
              className="mt-12 grid gap-3 border-t border-line pt-6 sm:grid-cols-2"
            >
              {adjacent.prev ? (
                <Link
                  to={`/docs/${adjacent.prev.slug}`}
                  className="flex flex-col gap-1 rounded-lg border border-line p-4 text-left transition-colors hover:bg-surface-subtle"
                >
                  <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                    <ArrowLeft className="size-3.5" />
                    上一篇
                  </span>
                  <span className="text-sm font-medium text-ink">{adjacent.prev.title}</span>
                </Link>
              ) : (
                <div />
              )}

              {adjacent.next && (
                <Link
                  to={`/docs/${adjacent.next.slug}`}
                  className="flex flex-col items-end gap-1 rounded-lg border border-line p-4 text-right transition-colors hover:bg-surface-subtle"
                >
                  <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                    下一篇
                    <ArrowRight className="size-3.5" />
                  </span>
                  <span className="text-sm font-medium text-ink">{adjacent.next.title}</span>
                </Link>
              )}
            </nav>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-surface-subtle/50 p-10 text-center">
            <h1 className="text-lg font-semibold text-ink">未找到对应文档</h1>
            <p className="mt-2 text-sm text-ink-muted">
              当前路径不存在，可从左侧目录选择章节或返回快速开始。
            </p>
            <Link
              to="/docs/getting-started"
              className="mt-5 inline-flex h-9 items-center rounded-md bg-brand px-4 text-sm font-medium text-brand-fg"
            >
              返回快速开始
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

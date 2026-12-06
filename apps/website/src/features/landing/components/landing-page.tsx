import { ArrowRight, Blocks, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { Link } from 'react-router';

const HIGHLIGHTS = [
  {
    icon: Blocks,
    title: '全栈垂直分治',
    description:
      '前后端与 PostgreSQL 按 Feature 垂直切片，跨模块仅通过公开 Facade、只读状态与事务型 Outbox 协作。',
  },
  {
    icon: ShieldCheck,
    title: '确定性静态围栏',
    description:
      '基于 Vite+ 一站式承载格式化、边界围栏、弃用 API 阻断、TypeScript 7 类型检查与 Angular 提交钩子。',
  },
  {
    icon: Sparkles,
    title: '原生 Agent 友好',
    description:
      '分级 AGENTS.md、脱钩源码的分层设计文档，以及 npx skills 与自有 skills/ 软链接协同工作流。',
  },
] as const;

export function LandingPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
      <section className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center rounded-full border border-line bg-surface-subtle px-3 py-1 text-xs font-medium text-ink-muted">
          Vite+ · TypeScript 7 · React 19 · Fastify v5 · PostgreSQL
        </span>
        <h1 className="mt-6 text-4xl font-bold tracking-tight text-ink md:text-5xl">
          面向人类与 AI Agent 的全栈垂直分治 Monorepo 模板
        </h1>
        <p className="mt-5 text-base leading-7 text-ink-muted md:text-lg">
          用单一 Vite+
          工具链收口构建、测试、边界检查与提交门禁；以独立闭环的业务切片控制复杂度，让每个需求改动清晰可控。
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/docs/getting-started"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-brand-fg transition-opacity hover:opacity-90"
          >
            <span>阅读快速开始</span>
            <ArrowRight className="size-4" />
          </Link>
          <Link
            to="/docs/architecture"
            className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-5 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
          >
            了解架构设计
          </Link>
        </div>

        <div className="mx-auto mt-10 max-w-md rounded-xl border border-line bg-brand px-4 py-3 text-left font-mono text-sm text-brand-fg shadow-xs">
          <div className="flex items-center gap-2 text-xs text-brand-fg/70">
            <Terminal className="size-3.5" />
            <span>三步启动全仓开发环境</span>
          </div>
          <pre className="mt-2 overflow-x-auto text-xs leading-6">
            {`vp install\nvp run dev\nvp run verify`}
          </pre>
        </div>
      </section>

      <section className="mt-20 grid gap-5 md:grid-cols-3">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.title}
              className="rounded-xl border border-line bg-surface p-6 shadow-xs"
            >
              <div className="inline-flex size-10 items-center justify-center rounded-lg bg-surface-subtle text-ink">
                <Icon className="size-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-ink">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-ink-muted">{item.description}</p>
            </article>
          );
        })}
      </section>
    </div>
  );
}

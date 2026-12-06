import { BookOpen, Layers } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';

export function WebsiteLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight text-ink">
            <Layers className="size-5" />
            <span>Vite+ Starter</span>
          </Link>

          <nav className="flex items-center gap-2">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand text-brand-fg'
                    : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                }`
              }
            >
              首页
            </NavLink>
            <NavLink
              to="/docs"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand text-brand-fg'
                    : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                }`
              }
            >
              <BookOpen className="size-4" />
              <span>文档</span>
            </NavLink>
            <a
              href="http://localhost:5173"
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
            >
              打开示例应用
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line py-8 text-center text-xs text-ink-muted">
        Vite+ Full-Stack Vertical Feature Starter · Built with Vite+, React 19 & Tailwind CSS v4
      </footer>
    </div>
  );
}

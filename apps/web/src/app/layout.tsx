import { Link, NavLink, Outlet } from 'react-router';
import { UserSwitcher } from '../features/auth/public';
import { HealthBadge } from '../features/health/public';
import { useSelectedTaskCount } from '../features/tasks/state';
import { ToastViewport } from '../shared/components/toast-viewport';

export function RootLayout() {
  const selectedTaskCount = useSelectedTaskCount();

  return (
    <div className="shell">
      <header className="topbar">
        <nav className="nav">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : undefined)}>
            Home
          </NavLink>
          <NavLink to="/tasks" className={({ isActive }) => (isActive ? 'active' : undefined)}>
            Tasks{selectedTaskCount > 0 ? ` (${selectedTaskCount})` : ''}
          </NavLink>
        </nav>
        <div className="row">
          <UserSwitcher />
          <HealthBadge />
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <ToastViewport />
    </div>
  );
}

export function HomePage() {
  return (
    <section className="card">
      <h1 style={{ marginTop: 0 }}>Vite+ 全栈垂直分治 Starter 模板</h1>
      <p>
        React 19 + React Router + TanStack Query + Zustand + Fastify v5 +
        PostgreSQL，包含全局共享层、跨 Feature 契约暴露、认证门禁与事务型 Outbox 示例。
      </p>
      <Link
        to="/tasks"
        className="button"
        style={{ display: 'inline-block', textDecoration: 'none' }}
      >
        进入 Tasks 示例模块
      </Link>
    </section>
  );
}

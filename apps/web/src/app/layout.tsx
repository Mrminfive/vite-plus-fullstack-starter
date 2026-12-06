import { Link, NavLink, Outlet } from 'react-router';
import { HealthBadge } from '../features/health/public';

export function RootLayout() {
  return (
    <div className="shell">
      <header className="topbar">
        <nav className="nav">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : undefined)}>
            Home
          </NavLink>
          <NavLink to="/tasks" className={({ isActive }) => (isActive ? 'active' : undefined)}>
            Tasks
          </NavLink>
        </nav>
        <HealthBadge />
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

export function HomePage() {
  return (
    <section className="card">
      <h1 style={{ marginTop: 0 }}>Vite+ Full-Stack Vertical Feature Starter</h1>
      <p>
        React 19 + React Router + TanStack Query + Zustand + Fastify v5 + PostgreSQL, organized as
        self-contained vertical features.
      </p>
      <Link
        to="/tasks"
        className="button"
        style={{ display: 'inline-block', textDecoration: 'none' }}
      >
        Open Tasks Feature
      </Link>
    </section>
  );
}

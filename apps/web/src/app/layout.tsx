import { Link, NavLink, Outlet } from 'react-router';
import { ToastViewport } from '@/shared/components/toast-viewport';
import { Button } from '@/shared/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import { cn } from '@/shared/utils/cn';
import { UserSwitcher } from '../features/auth/public';
import { HealthBadge } from '../features/health/public';
import { useSelectedTaskCount } from '../features/tasks/state';

export function RootLayout() {
  const selectedTaskCount = useSelectedTaskCount();

  return (
    <div className="mx-auto max-w-[860px] px-4 pt-6 pb-16">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <nav className="flex items-center gap-2">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              cn(
                'rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )
            }
          >
            Home
          </NavLink>
          <NavLink
            to="/tasks"
            className={({ isActive }) =>
              cn(
                'rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )
            }
          >
            Tasks{selectedTaskCount > 0 ? ` (${selectedTaskCount})` : ''}
          </NavLink>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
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
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Vite+ 全栈垂直分治 Starter 模板</CardTitle>
        <CardDescription>
          React 19 + shadcn/ui + Tailwind CSS v4 + React Router + TanStack Query + Zustand + Fastify
          v5 + PostgreSQL，按 Feature 垂直分层闭环。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild>
          <Link to="/tasks">进入 Tasks 示例模块</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

import type { ReactNode } from 'react';
import { LayoutDashboard, Leaf, LogOut, ShieldCheck, Store } from 'lucide-react';
import Brand from './Brand';

export default function ManagementLayout({
  role,
  onBackToMarketplace,
  onLogout,
  children,
}: {
  role: 'Restaurant' | 'Administrator';
  onBackToMarketplace?: () => void;
  onLogout?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-screen max-w-screen-2xl">
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-white p-6 lg:flex">
        <Brand />
        <p className="mb-8 mt-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          {role} workspace
        </p>
        <div className="flex items-center gap-3 rounded-xl bg-green-50 px-4 py-3 text-sm font-bold text-primary">
          <LayoutDashboard aria-hidden="true" className="h-5 w-5 shrink-0" />
          Overview
        </div>
        {onBackToMarketplace && (
          <button
            type="button"
            onClick={onBackToMarketplace}
            className="mt-2 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-muted-foreground hover:bg-muted"
          >
            <Store aria-hidden="true" className="h-5 w-5 shrink-0" />
            Marketplace
          </button>
        )}
        <div className="mt-auto rounded-2xl bg-primary p-5 text-white">
          <Leaf aria-hidden="true" className="mb-3 h-7 w-7 shrink-0" />
          <h3 className="text-lg font-bold">
            Better business.<br />Less waste.
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-green-50">
            Every rescued meal is a step toward a more sustainable neighborhood.
          </p>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-6 py-4">
          <span className="flex items-center gap-2 text-sm font-bold">
            <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
            {role} workspace
          </span>
          <div className="flex items-center gap-2">
            {onBackToMarketplace && (
              <button
                type="button"
                onClick={onBackToMarketplace}
                className="rounded-lg border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted lg:hidden"
              >
                Marketplace
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
              >
                <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                Sign out
              </button>
            )}
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}

import Link from "next/link";
import { BarChart3, Building2, ChevronDown, Contact, LayoutDashboard, Settings, Target, Users, CheckSquare, Search, Plus, Bell, Megaphone } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

const items = [
  { href: "/home", label: "Home", icon: LayoutDashboard, module: "reports" },
  { href: "/contacts", label: "Contacts", icon: Contact, module: "contacts" },
  { href: "/companies", label: "Companies", icon: Building2, module: "companies" },
  { href: "/leads", label: "Leads", icon: Users, module: "leads" },
  { href: "/deals", label: "Deals", icon: Target, module: "deals" },
  { href: "/tasks", label: "Tasks", icon: CheckSquare, module: "tasks" },
  { href: "/marketing", label: "Marketing", icon: Megaphone, module: "marketing" },
  { href: "/reports", label: "Reports", icon: BarChart3, module: "reports" },
];

export function AppShell({ children, name, roleName, permissions, unreadNotifications, canViewNotifications }: { children: React.ReactNode; name: string; roleName: string; permissions: Record<string, unknown>; unreadNotifications: number; canViewNotifications: boolean }) {
  const visible = items.filter((item) => {
    const modulePermissions = permissions[item.module] as { view?: unknown } | undefined;
    return modulePermissions && modulePermissions.view !== "NONE";
  });

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center border-b border-slate-200 bg-white px-4">
        <Link href="/home" className="flex w-52 items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ff6b35] font-bold text-white">Z</div>
          <span className="font-semibold">ZY CRM</span>
        </Link>
        <button className="ml-4 flex h-10 w-[min(420px,38vw)] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500">
          <Search size={16} /> Search records <kbd className="ml-auto rounded border bg-white px-1.5 py-0.5 text-xs">Ctrl K</kbd>
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button className="flex h-9 items-center gap-1.5 rounded-lg bg-[#ff6b35] px-3 text-sm font-semibold text-white"><Plus size={16} /> Create</button>
          <ThemeToggle />
          {canViewNotifications && <Link href="/notifications" aria-label="Notifications" className="relative flex h-9 w-9 items-center justify-center text-slate-600"><Bell size={18} />{unreadNotifications > 0 && <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>}</Link>}
          <form action="/logout" method="post">
            <button type="submit" className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm" title="Sign out"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">{name.slice(0, 1)}</span><ChevronDown size={14} /></button>
          </form>
        </div>
      </header>
      <aside className="fixed bottom-0 left-0 top-16 z-20 w-52 border-r border-slate-200 bg-white px-3 py-4">
        <nav className="space-y-1">
          {visible.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950">
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
        {(permissions.admin as { access?: boolean } | undefined)?.access && (
          <Link href="/admin/users" className="absolute bottom-4 left-3 right-3 flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100"><Settings size={18} /> Admin</Link>
        )}
      </aside>
      <main className="ml-52 pt-16">
        <div className="border-b border-slate-200 bg-white px-7 py-5">
          <div className="text-xs font-medium text-slate-400">{roleName}</div>
        </div>
        {children}
      </main>
    </div>
  );
}

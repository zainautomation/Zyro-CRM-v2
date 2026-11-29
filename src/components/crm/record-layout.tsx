import Link from "next/link";
import { ArrowLeft, Building2, Mail, MoreHorizontal, Phone, Plus } from "lucide-react";

export function RecordLayout({
  backHref,
  backLabel,
  title,
  subtitle,
  properties,
  children,
  associations,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: string;
  properties: Array<{ label: string; value: React.ReactNode }>;
  children: React.ReactNode;
  associations: React.ReactNode;
}) {
  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#f7f8fa]">
      <div className="flex h-16 items-center border-b border-slate-200 bg-white px-7">
        <Link href={backHref} className="mr-4 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500"><ArrowLeft size={16} /></Link>
        <div className="text-sm text-slate-500">{backLabel}</div>
        <div className="mx-3 text-slate-300">/</div>
        <div className="font-semibold">{title}</div>
        <button className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200"><MoreHorizontal size={18} /></button>
      </div>
      <div className="grid grid-cols-[280px_minmax(420px,1fr)_280px]">
        <aside className="min-h-[calc(100vh-128px)] border-r border-slate-200 bg-white px-5 py-6">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#eef1f5] text-xl font-semibold text-slate-700">{title.slice(0, 1).toUpperCase()}</div>
          <h1 className="text-xl font-semibold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-5 grid grid-cols-4 gap-2">
            {[Mail, Phone, Building2, Plus].map((Icon, index) => <button key={index} title="Quick action" className="flex h-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"><Icon size={16} /></button>)}
          </div>
          <div className="mt-7 space-y-4">
            {properties.map((property) => <div key={property.label}><div className="text-xs text-slate-400">{property.label}</div><div className="mt-1 text-sm">{property.value || "-"}</div></div>)}
          </div>
        </aside>
        <section className="border-r border-slate-200">
          {children}
        </section>
        <aside className="min-h-[calc(100vh-128px)] bg-white px-5 py-6">{associations}</aside>
      </div>
    </div>
  );
}

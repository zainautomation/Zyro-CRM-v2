import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, getSession } from "@/lib/session";

export const instant = false;

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export default async function LoginPage() {
  if (await getSession()) redirect("/home");

  async function login(formData: FormData) {
    "use server";
    const parsed = loginSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) redirect("/login?error=invalid");

    const user = await prisma.user.findFirst({
      where: { email: parsed.data.email.toLowerCase(), status: "ACTIVE" },
    });
    if (!user?.passwordHash || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      redirect("/login?error=invalid");
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await createSession(user.id);
    redirect("/home");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f6fb] px-4">
      <form action={login} className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60">
        <div className="mb-8">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#ff6b35] text-xl font-bold text-white">Z</div>
          <h1 className="text-2xl font-semibold text-slate-900">Sign in to ZY CRM</h1>
          <p className="mt-1 text-sm text-slate-500">Use your workspace account</p>
        </div>
        <label className="mb-4 block text-sm font-medium text-slate-700">
          Email
          <input name="email" type="email" required defaultValue="admin@zycrm.local" className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#ff6b35] focus:ring-2 focus:ring-[#ff6b35]/15" />
        </label>
        <label className="mb-6 block text-sm font-medium text-slate-700">
          Password
          <input name="password" type="password" required defaultValue="Admin123!" className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-[#ff6b35] focus:ring-2 focus:ring-[#ff6b35]/15" />
        </label>
        <button type="submit" className="h-11 w-full rounded-lg bg-[#ff6b35] text-sm font-semibold text-white hover:bg-[#e85d2c]">Sign in</button>
      </form>
    </main>
  );
}

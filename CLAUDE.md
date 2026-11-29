# ZY CRM build rules

- Stack: Next.js App Router, TypeScript, Tailwind, shadcn-style components, Prisma, SQLite for local development (replace with PostgreSQL for production), Zod.
- Follow the phased CRM specification in CRM_SPEC.md.
- Every create/update/delete and permission check must go through a server-side service.
- Every API route and server action must call authorize(user, resource, action, record?) before data access.
- Emit audit/activity/domain events after successful writes.
- Never expose deal.amount to roles without deal amount view or export permission.

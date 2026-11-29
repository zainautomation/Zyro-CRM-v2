export default function ApiDocsPage() {
  return (
    <div className="p-7">
      <div className="mb-6"><p className="text-sm text-slate-500">Admin</p><h1 className="text-2xl font-semibold">API Documentation</h1></div>
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold">Authentication</h2>
          <p className="mt-2 text-sm text-slate-500">Send the API key through the Authorization header.</p>
          <pre className="mt-4 rounded-lg bg-slate-950 p-4 text-xs text-slate-200">Authorization: Bearer crm_live_xxxxxxxx</pre>
          <h2 className="mt-8 text-lg font-semibold">Create a contact</h2>
          <pre className="mt-3 overflow-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-200">{`curl -X POST "$CRM_URL/api/v1/contacts" \\
  -H "Authorization: Bearer $CRM_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"firstName":"Jane","lastName":"Doe","email":"jane@example.com"}'`}</pre>
        </section>
        <aside className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">OpenAPI 3 spec</h2>
          <a href="/api/v1/openapi.json" target="_blank" className="mt-3 inline-block rounded-lg border border-slate-300 px-3 py-2 text-sm">Download JSON</a>
          <h2 className="mt-6 font-semibold">Default limits</h2>
          <p className="mt-2 text-sm text-slate-500">100 requests/minute per API key</p>
        </aside>
      </div>
    </div>
  );
}

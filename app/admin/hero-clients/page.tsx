import { EditHeroClientDialog, HeroClientForm } from "@/app/admin/hero-clients/hero-client-form";
import { ContentOrder } from "@/app/admin/content-order";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminAccess } from "@/lib/admin-auth";
import { type HeroClient, getHeroClients } from "@/lib/hero-clients";
import { getMongoDb } from "@/lib/mongodb";

type AdminHeroClientsPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
    | Record<string, string | string[] | undefined>;
};

export default async function AdminHeroClientsPage({
  searchParams,
}: AdminHeroClientsPageProps = {}) {
  await requireAdminAccess();
  const db = await getMongoDb();
  const clients = await getHeroClients(db);
  const params = await searchParams;
  const status = firstValue(params?.status);
  const error = firstValue(params?.error);
  const editId = firstValue(params?.edit);
  const editing = clients.find((client) => client.id === editId);
  if (editId && !editing) notFound();

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--lumivale-panel)]">
          Client Management
        </p>
        <h1 className="mt-3 text-3xl font-semibold text-[var(--lumivale-ink)]">
          Clients
        </h1>
        <p className="mt-3 text-sm leading-7 text-[var(--lumivale-muted)]">
          Manage company details, contact information, and the logos shown on the homepage.
        </p>
      </header>

      {status === "created" ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Client added.
        </p>
      ) : null}
      {status === "saved" && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Client updated.
        </p>
      )}
      {status === "removed" ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Hero client removed.
        </p>
      ) : null}
      {status === "order-saved" ? (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Sort order saved.
        </p>
      ) : null}
      {error && !editing ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {error}
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <section className="min-w-0 self-start rounded-[24px] border border-[var(--lumivale-admin-border)] bg-white p-6 shadow-[0_20px_60px_rgba(5,43,32,0.06)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--lumivale-panel)]">
            Company details
          </p>
          <h2 className="mt-3 text-xl font-semibold text-[var(--lumivale-ink)]">
            New client
          </h2>
          <HeroClientForm />
        </section>

        <section className="min-w-0 rounded-[24px] border border-[var(--lumivale-admin-border)] bg-white p-6 shadow-[0_20px_60px_rgba(5,43,32,0.06)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--lumivale-panel)]">
                Browse
              </p>
              <h2 className="mt-3 text-xl font-semibold text-[var(--lumivale-ink)]">
                Client directory
              </h2>
            </div>
            <p className="text-sm text-[var(--lumivale-muted)]">
              {clients.length} total
            </p>
          </div>

          <div className="mt-5">
            {clients.length === 0 ? (
              <div className="p-8">
                <p className="text-lg font-semibold text-[var(--lumivale-ink)]">
                  No clients yet.
                </p>
                <p className="mt-2 text-sm leading-7 text-[var(--lumivale-muted)]">
                  Add a company to start the directory.
                </p>
              </div>
            ) : (
              <ContentOrder
                key={JSON.stringify(clients.map(({ id }) => id).sort())}
                className="grid gap-px overflow-hidden rounded-[20px] border border-[var(--lumivale-admin-border)] bg-[var(--lumivale-admin-border)] [&>[data-order-id]]:bg-[#fcfdff]"
                items={clients.map((client) => ({
                  id: client.id,
                  title: client.clientName,
                  content: <HeroClientCard client={client} />,
                }))}
                endpoint="/api/admin/reorder/hero-clients"
              />
            )}
          </div>
        </section>
      </div>
      {editing && <EditHeroClientDialog key={editing.id} client={editing} error={error} />}
    </section>
  );
}

function HeroClientCard({ client }: { client: HeroClient }) {
  return (
    <article className="px-4 py-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="grid h-14 w-24 place-items-center rounded-xl border border-[var(--lumivale-admin-border)] bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={client.logoUrl}
              alt={`${client.clientName} logo`}
              className="max-h-8 max-w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-[var(--lumivale-ink)]">
              {client.clientName}
            </h3>
            <p className="mt-1 text-xs text-[var(--lumivale-muted)]">
              {client.showInHero === false ? "Hidden from hero" : "Shown in hero"}
            </p>
            {[client.contactName, client.contactEmail, client.contactPhone].filter(Boolean).map((value, index) => (
              <p key={index} className="mt-1 break-all text-sm text-[var(--lumivale-muted)]">{value}</p>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-2 sm:shrink-0">
          <Link href={`/admin/hero-clients?edit=${encodeURIComponent(client.id)}`} scroll={false} className="inline-flex min-h-9 items-center rounded-lg border border-[var(--lumivale-admin-border)] px-3 text-sm font-semibold">
            Edit
          </Link>
          <form action={`/api/admin/hero-clients/${client.id}`} method="post">
            <button type="submit" name="action" value={client.showInHero === false ? "show" : "hide"} className="min-h-9 rounded-lg bg-[var(--lumivale-panel)] px-3 text-sm font-semibold text-white">
              {client.showInHero === false ? "Show in hero" : "Hide from hero"}
            </button>
          </form>
          <form action={`/api/admin/hero-clients/${client.id}`} method="post">
            <button
              type="submit"
              name="action"
              value="remove"
              className="min-h-9 rounded-lg border border-[var(--lumivale-admin-border)] px-3 text-sm font-semibold text-[var(--lumivale-panel)] transition hover:border-[var(--lumivale-panel)]"
            >
              Remove
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

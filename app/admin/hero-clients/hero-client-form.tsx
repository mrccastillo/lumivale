"use client";

import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LuX } from "react-icons/lu";
import type { HeroClient } from "@/lib/hero-clients";

const fieldClassName =
  "min-h-12 w-full rounded-[16px] border border-[var(--lumivale-line)] bg-white px-4 py-3 text-sm text-[var(--lumivale-ink)] outline-none transition focus:border-[var(--lumivale-accent)]";

export function EditHeroClientDialog({ client, error }: { client: HeroClient; error?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        router.replace("/admin/hero-clients", { scroll: false });
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-[24px] border border-[var(--lumivale-admin-border)] bg-white p-5 text-[var(--lumivale-ink)] shadow-2xl backdrop:bg-[#031410]/65 sm:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={titleId} className="text-2xl font-semibold">Edit client</h2>
          <p className="mt-1 break-words text-sm text-[var(--lumivale-admin-muted)]">{client.clientName}</p>
        </div>
        <Link href="/admin/hero-clients" replace scroll={false} aria-label="Close edit client" className="shrink-0 rounded-lg border border-[var(--lumivale-admin-border)] p-2 hover:bg-[var(--lumivale-admin-chip)]">
          <LuX size={18} aria-hidden />
        </Link>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
      <HeroClientForm client={client} />
    </dialog>
  );
}

export function HeroClientForm({ client }: { client?: HeroClient }) {
  const logoInput = useRef<HTMLInputElement>(null);
  const logoId = useId();
  const [fileName, setFileName] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files.item(0);
    const input = logoInput.current;

    if (!file || !input) {
      return;
    }

    const transfer = new DataTransfer();

    transfer.items.add(file);
    input.files = transfer.files;
    setFileName(file.name);
  }

  return (
    <form
      action={client ? `/api/admin/hero-clients/${client.id}` : "/api/admin/hero-clients"}
      method="post"
      encType="multipart/form-data"
      className="mt-6 grid gap-4"
    >
      {client && <input type="hidden" name="action" value="save" />}
      <Field label="Company name" name="clientName" required type="text" value={client?.clientName} />
      <Field label="Contact name" name="contactName" type="text" value={client?.contactName} />
      <Field label="Contact email" name="contactEmail" type="email" value={client?.contactEmail} />
      <Field label="Contact phone" name="contactPhone" type="tel" value={client?.contactPhone} />

      <div>
        <label
          htmlFor={logoId}
          onDragEnter={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-[18px] border border-dashed px-5 py-6 text-center transition ${
            isDragging
              ? "border-[var(--lumivale-accent)] bg-[#eafaf2]"
              : "border-[var(--lumivale-admin-border)] bg-[#fbfcff] hover:border-[var(--lumivale-accent)]"
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--lumivale-panel)]">
            Client logo
          </span>
          <span className="mt-3 text-sm font-semibold text-[var(--lumivale-ink)]">
            {fileName || (client ? "Drop or browse to replace the current logo" : "Drop image here or browse")}
          </span>
          <span className="mt-2 text-xs leading-5 text-[var(--lumivale-muted)]">
            PNG, JPG, WebP, or GIF. Maximum size: 5MB.
          </span>
        </label>
        <input
          ref={logoInput}
          id={logoId}
          name="logoFile"
          type="file"
          aria-label="Client logo"
          accept="image/png,image/jpeg,image/webp,image/gif"
          required={!client}
          className="sr-only"
          onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")}
        />
      </div>

      {!client && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="showInHero" />
          Show logo in homepage hero
        </label>
      )}
      <button
        type="submit"
        className="mt-2 inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--lumivale-panel)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--lumivale-admin-panel-soft)]"
      >
        {client ? "Save client" : "Add client"}
      </button>
      {client && <Link href="/admin/hero-clients" replace scroll={false} className="justify-self-center rounded-md px-3 py-1 text-sm font-semibold text-[var(--lumivale-panel)] hover:bg-[var(--lumivale-admin-chip)]">Cancel</Link>}
    </form>
  );
}

function Field({
  label,
  name,
  required,
  type,
  value,
}: {
  label: string;
  name: string;
  required?: boolean;
  type: string;
  value?: string;
}) {
  const fieldId = useId();
  return (
    <div>
      <label
        htmlFor={fieldId}
        className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--lumivale-admin-muted)]"
      >
        {label}
      </label>
      <input id={fieldId} name={name} required={required} type={type} defaultValue={value} className={fieldClassName} />
    </div>
  );
}

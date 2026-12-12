"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { LuChevronDown, LuChevronUp, LuGripVertical } from "react-icons/lu";

type OrderItem = { id: string; title: string; content: ReactNode };
type Drag = { id: string; index: number; slots: DOMRect[] };
type Props = {
  items: OrderItem[];
  allIds?: string[];
  endpoint: string;
  className?: string;
  viewLink?: { href: string; label: string };
};

export function ContentOrder({ items, allIds, endpoint, className, viewLink }: Props) {
  const reduceMotion = useReducedMotion();
  const list = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<{ id: string; index: number } | null>(null);
  const initial = items.map(({ id }) => id);
  const [change, setChange] = useState<{ base: string; order: string[] } | null>(null);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const base = JSON.stringify(initial);
  const order = change?.base === base ? change.order : (saved ?? initial);
  const dirty = change?.base === base && JSON.stringify(change.order) !== JSON.stringify(saved ?? initial);
  const enabled = items.length > 1;
  const visible = new Map(items.map((item) => [item.id, item]));
  const displayOrder = preview ? moveItem(order, preview.id, preview.index) : order;

  function move(id: string, index: number) {
    if (saving || index < 0 || index >= order.length || order[index] === id) return;
    setChange({ base, order: moveItem(order, id, index) });
    setError("");
    setMessage(`${visible.get(id)?.title} moved to position ${index + 1}.`);
  }

  function startDrag(event: DragEvent<HTMLButtonElement>, id: string) {
    if (saving || !list.current) return;
    const bounds = list.current.getBoundingClientRect();
    const cards = [...list.current.children] as HTMLElement[];
    const slots = order.map((key) => {
      const rect = cards.find((card) => card.dataset.orderId === key)!.getBoundingClientRect();
      return new DOMRect(rect.x - bounds.x, rect.y - bounds.y, rect.width, rect.height);
    });
    const card = event.currentTarget.closest<HTMLElement>("[data-order-id]")!;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    const rect = card.getBoundingClientRect();
    event.dataTransfer.setDragImage(card, event.clientX - rect.left, event.clientY - rect.top);
    const index = order.indexOf(id);
    drag.current = { id, index, slots };
    setPreview({ id, index });
  }

  function previewDrop(event: DragEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const index = current.slots.findIndex((slot) =>
      x >= slot.left && x <= slot.right && y >= slot.top && y <= slot.bottom,
    );
    if (index < 0 || index === current.index) return;
    current.index = index;
    setPreview({ id: current.id, index });
  }

  function endDrag() {
    drag.current = null;
    setPreview(null);
  }

  async function save(refresh: () => void) {
    setSaving(true);
    setError("");
    setMessage("");
    const visibleIds = new Set(initial);
    let next = 0;
    const fullOrder = (allIds ?? initial).map((id) => visibleIds.has(id) ? order[next++] : id);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: fullOrder }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save order.");
      setSaved(order);
      setChange(null);
      setMessage("Order saved.");
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save order.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      {(enabled || viewLink || message || error) && (
        <div className={`mb-3 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--lumivale-admin-muted)] ${dirty ? "sticky top-[76px] z-10 rounded-lg border border-[var(--lumivale-admin-border)] bg-white px-3 py-2 shadow-sm" : ""}`}>
          {enabled && <p>Drag the handles to reorder.</p>}
          {viewLink && <Link href={viewLink.href} className="font-semibold text-[var(--lumivale-panel)] underline underline-offset-4">{viewLink.label}</Link>}
          {dirty && (
            <div className="ml-auto flex items-center gap-3">
              <button type="button" disabled={saving} onClick={() => { setChange(null); setMessage(""); setError(""); }} className="rounded px-2 py-1 underline disabled:opacity-50">Reset</button>
              <SaveButton saving={saving} onSave={save} />
            </div>
          )}
          <p role="status" className={dirty ? "sr-only" : ""}>{message}</p>
          {error && <p role="alert" className="basis-full text-red-700">{error}</p>}
        </div>
      )}
      <div
        ref={list}
        className={className}
        onDragOver={previewDrop}
        onDrop={(event) => {
          if (!drag.current) return;
          event.preventDefault();
          move(drag.current.id, drag.current.index);
          endDrag();
        }}
      >
        {order.map((id, index) => {
          const item = visible.get(id);
          if (!item) return null;
          const isPlaceholder = preview?.id === id;
          return (
            <motion.div
              key={id}
              data-order-id={id}
              layout={reduceMotion ? false : "position"}
              transition={{ layout: { duration: 0.18, ease: "easeOut" } }}
              style={{ order: displayOrder.indexOf(id) }}
              className="relative min-w-0"
            >
              <div className={`grid h-full min-w-0 grid-cols-[auto_minmax(0,1fr)] ${isPlaceholder ? "opacity-0" : ""}`}>
                {enabled && (
                  <div className="flex flex-col items-center justify-center gap-0.5 px-1 text-[var(--lumivale-panel)]">
                    <button type="button" aria-label={`Move ${item.title} up`} disabled={saving || index === 0} onClick={() => move(id, index - 1)} className="rounded p-1 hover:bg-[var(--lumivale-admin-chip)] disabled:opacity-30"><LuChevronUp aria-hidden size={14} /></button>
                    <button
                      type="button"
                      aria-label={`Drag ${item.title}`}
                      title="Drag or press the up and down arrow keys"
                      draggable={!saving}
                      disabled={saving}
                      onDragStart={(event) => startDrag(event, id)}
                      onDragEnd={endDrag}
                      onKeyDown={(event) => {
                        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                        event.preventDefault();
                        move(id, index + (event.key === "ArrowUp" ? -1 : 1));
                      }}
                      className="cursor-grab rounded p-1.5 text-[var(--lumivale-panel)] hover:bg-[var(--lumivale-admin-chip)] active:cursor-grabbing disabled:opacity-40"
                    >
                      <LuGripVertical aria-hidden size={17} />
                    </button>
                    <button type="button" aria-label={`Move ${item.title} down`} disabled={saving || index === order.length - 1} onClick={() => move(id, index + 1)} className="rounded p-1 hover:bg-[var(--lumivale-admin-chip)] disabled:opacity-30"><LuChevronDown aria-hidden size={14} /></button>
                  </div>
                )}
                <div className={`min-w-0 [&>article]:h-full ${enabled ? "" : "col-span-2"}`}>{item.content}</div>
              </div>
              {isPlaceholder && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-lg border-2 border-dashed border-[var(--lumivale-panel)] bg-[var(--lumivale-admin-chip)] px-3 text-center text-sm font-semibold text-[var(--lumivale-panel)]">
                  Drop {item.title} here
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function moveItem(order: string[], id: string, index: number) {
  const next = order.filter((item) => item !== id);
  next.splice(index, 0, id);
  return next;
}

function SaveButton({ saving, onSave }: { saving: boolean; onSave: (refresh: () => void) => void }) {
  const router = useRouter();
  return (
    <button type="button" disabled={saving} onClick={() => onSave(() => router.refresh())} className="rounded-md bg-[var(--lumivale-panel)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
      {saving ? "Saving…" : "Save order"}
    </button>
  );
}

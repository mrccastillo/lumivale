import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Db } from "mongodb";
import { reorderCaseStudies } from "@/lib/case-study-order";
import { getAdminCaseStudies } from "@/lib/case-studies";
import { ContentOrder } from "@/app/admin/content-order";
vi.mock("@/lib/case-studies", () => ({ getAdminCaseStudies: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const studies = [{ slug: "a", title: "Alpha", status: "published" }, { slug: "b", title: "Beta", status: "draft" }];
const cards = studies.map(({ slug, title }) => ({ id: slug, title, content: <article>{title}</article> }));
const bulkWrite = vi.fn();
const db = { collection: () => ({ bulkWrite }) } as unknown as Db;
beforeEach(() => { vi.clearAllMocks(); vi.mocked(getAdminCaseStudies).mockResolvedValue(studies as Awaited<ReturnType<typeof getAdminCaseStudies>>); });

test("validates the complete order before changing anything", async () => {
  await expect(reorderCaseStudies(db, ["a", "a"])).rejects.toThrow("once");
  await expect(reorderCaseStudies(db, ["a"])).rejects.toThrow("changed");
  await expect(reorderCaseStudies(db, ["a", "unknown"])).rejects.toThrow("changed");
  expect(bulkWrite).not.toHaveBeenCalled();
});
test("stores consecutive positions without overwriting existing story content", async () => {
  await reorderCaseStudies(db, ["b", "a"]);
  const writes = bulkWrite.mock.calls[0][0];
  expect(writes[0].updateOne.filter).toEqual({ slug: "b" });
  expect(writes[0].updateOne.update.$set.sortOrder).toBe(1);
  expect(writes[1].updateOne.update.$set.sortOrder).toBe(2);
  expect(writes[0].updateOne.update.$set).not.toHaveProperty("title");
  expect(writes[0].updateOne.update.$setOnInsert.title).toBe("Beta");
});
test("moves, resets, and saves while preserving items outside the visible list", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  vi.stubGlobal("fetch", fetchMock);
  render(<ContentOrder items={cards} allIds={["a", "off-page", "b"]} endpoint="/api/admin/case-studies/reorder" />);
  fireEvent.click(screen.getByRole("button", { name: "Move Beta up" }));
  expect(screen.getByRole("button", { name: "Move Beta up" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(screen.getByRole("button", { name: "Move Alpha up" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Move Alpha down" }));
  fireEvent.click(screen.getByRole("button", { name: "Save order" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ order: ["b", "off-page", "a"] });
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Order saved"));
  vi.unstubAllGlobals();
});

test("previews the drop position inline and moves the surrounding card before saving", () => {
  render(<ContentOrder items={cards} endpoint="/api/admin/case-studies/reorder" />);
  const [alpha, beta] = screen.getAllByRole("article").map(
    (card) => card.closest<HTMLElement>("[data-order-id]")!,
  );
  vi.spyOn(alpha, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 50));
  vi.spyOn(beta, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 50, 100, 50));
  const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn() };
  fireEvent.dragStart(screen.getByRole("button", { name: "Drag Beta" }), { dataTransfer });
  const over = new MouseEvent("dragover", { bubbles: true, cancelable: true, clientX: 20, clientY: 20 });
  Object.defineProperty(over, "dataTransfer", { value: dataTransfer });
  fireEvent(alpha, over);
  expect(screen.getByText("Drop Beta here")).toBeInTheDocument();
  expect(alpha.style.order).toBe("1");
  expect(beta.style.order).toBe("0");
  fireEvent.drop(alpha);
  expect(screen.queryByText("Drop Beta here")).not.toBeInTheDocument();
  expect(screen.getAllByRole("article")[0]).toHaveTextContent("Beta");
  expect(screen.getByRole("button", { name: "Save order" })).toBeEnabled();
});

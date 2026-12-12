import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const requireAdminAccessMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue({
    adminId: "admin-1",
    email: "admin@example.com",
  }),
);
const getMongoDbMock = vi.hoisted(() => vi.fn().mockResolvedValue("test-db"));
const getHeroClientsMock = vi.hoisted(() => vi.fn());
const createHeroClientMock = vi.hoisted(() => vi.fn());
const deleteHeroClientMock = vi.hoisted(() => vi.fn());
const updateHeroClientSortOrderMock = vi.hoisted(() => vi.fn());
const setHeroClientVisibilityMock = vi.hoisted(() => vi.fn());
const parseHeroClientFormDataMock = vi.hoisted(() => vi.fn());
const uploadCoverImageMock = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/admin-auth", () => ({
  requireAdminAccess: requireAdminAccessMock,
}));

vi.mock("@/lib/mongodb", () => ({
  getMongoDb: getMongoDbMock,
}));

vi.mock("@/lib/hero-clients", () => ({
  createHeroClient: createHeroClientMock,
  getHeroClients: getHeroClientsMock,
  deleteHeroClient: deleteHeroClientMock,
  updateHeroClientSortOrder: updateHeroClientSortOrderMock,
  setHeroClientVisibility: setHeroClientVisibilityMock,
  parseHeroClientFormData: parseHeroClientFormDataMock,
}));

vi.mock("@/app/api/admin/blogs/upload-cover", () => ({
  uploadCoverImage: uploadCoverImageMock,
}));

beforeEach(() => {
  parseHeroClientFormDataMock.mockReturnValue({
    clientName: "Northstar",
    logoUrl: "https://example.com/northstar.svg",
  });
  createHeroClientMock.mockResolvedValue({ id: "hero-client-1" });
  deleteHeroClientMock.mockResolvedValue(undefined);
  uploadCoverImageMock.mockResolvedValue("https://res.cloudinary.com/demo/image/upload/logo.png");
});

afterEach(() => {
  requireAdminAccessMock.mockClear();
  getMongoDbMock.mockClear();
  createHeroClientMock.mockReset();
  deleteHeroClientMock.mockReset();
  updateHeroClientSortOrderMock.mockReset();
  parseHeroClientFormDataMock.mockReset();
  uploadCoverImageMock.mockReset();
});

describe("admin hero clients create route", () => {
  test("redirects back to the hero clients page after create", async () => {
    const { POST } = await import("@/app/api/admin/hero-clients/route");

    const response = await POST(
      new Request("http://localhost/api/admin/hero-clients", {
        method: "POST",
        body: new FormData(),
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/admin/hero-clients?status=created");
    expect(uploadCoverImageMock).toHaveBeenCalledWith(null);
    expect(createHeroClientMock).toHaveBeenCalledWith(
      "test-db",
      expect.objectContaining({ clientName: "Northstar" }),
    );
  });

  test("redirects back with an error when create fails", async () => {
    createHeroClientMock.mockRejectedValue(
      new Error("Client name and logo URL are required."),
    );
    const { POST } = await import("@/app/api/admin/hero-clients/route");

    const response = await POST(
      new Request("http://localhost/api/admin/hero-clients", {
        method: "POST",
        body: new FormData(),
      }),
    );
    const redirectUrl = new URL(response.headers.get("location")!, "http://localhost");

    expect(response.status).toBe(303);
    expect(redirectUrl.pathname).toBe("/admin/hero-clients");
    expect(redirectUrl.searchParams.get("error")).toBe(
      "Client name and logo URL are required.",
    );
  });
});

describe("admin client update route", () => {
  test.each([["hide", false], ["show", true]] as const)("%s changes hero visibility", async (action, visible) => {
    const { POST } = await import("@/app/api/admin/hero-clients/[id]/route");
    const body = new FormData();
    body.set("action", action);

    const response = await POST(
      new Request("http://localhost/api/admin/hero-clients/hero-client-1", { method: "POST", body }),
      { params: Promise.resolve({ id: "hero-client-1" }) },
    );

    expect(response.headers.get("location")).toBe("/admin/hero-clients?status=saved");
    expect(setHeroClientVisibilityMock).toHaveBeenLastCalledWith("test-db", "hero-client-1", visible);
    expect(deleteHeroClientMock).not.toHaveBeenCalled();
  });

  test("saves a submitted sort order for the selected client", async () => {
    const { POST } = await import("@/app/api/admin/hero-clients/[id]/route");
    const body = new FormData();
    body.set("action", "save-order");
    body.set("sortOrder", "-2");

    const response = await POST(
      new Request("http://localhost/api/admin/hero-clients/hero-client-1", { method: "POST", body }),
      { params: Promise.resolve({ id: "hero-client-1" }) },
    );

    expect(response.headers.get("location")).toBe("/admin/hero-clients?status=order-saved");
    expect(updateHeroClientSortOrderMock).toHaveBeenCalledWith("test-db", "hero-client-1", -2);
    expect(deleteHeroClientMock).not.toHaveBeenCalled();
  });

  test("redirects back to the hero clients page after remove", async () => {
    const { POST } = await import("@/app/api/admin/hero-clients/[id]/route");

    const response = await POST(
      new Request("http://localhost/api/admin/hero-clients/hero-client-1", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "hero-client-1" }) },
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/admin/hero-clients?status=removed");
    expect(deleteHeroClientMock).toHaveBeenCalledWith("test-db", "hero-client-1");
  });
});

test("reorders the whole client directory through the shared endpoint", async () => {
  const { POST } = await import("@/app/api/admin/reorder/[section]/route");
  const bulkWrite = vi.fn().mockResolvedValue({ matchedCount: 2, upsertedCount: 0 });
  const collection = vi.fn().mockReturnValue({ bulkWrite });
  const session = { withTransaction: (save: () => Promise<void>) => save() };
  getHeroClientsMock.mockResolvedValueOnce([{ id: "shown-company" }, { id: "hidden-company" }]);
  getMongoDbMock.mockResolvedValueOnce({
    collection,
    client: { withSession: (save: (value: typeof session) => Promise<void>) => save(session) },
  });

  const response = await POST(
    new Request("http://localhost/api/admin/reorder/hero-clients", {
      method: "POST",
      body: JSON.stringify({ order: ["hidden-company", "shown-company"] }),
    }),
    { params: Promise.resolve({ section: "hero-clients" }) },
  );

  expect(response.ok).toBe(true);
  expect(collection).toHaveBeenCalledWith("heroClients");
  expect(bulkWrite.mock.calls[0][0].map((operation: {
    updateOne: { filter: { _id: string }; update: { $set: { sortOrder: number } } };
  }) => [operation.updateOne.filter._id, operation.updateOne.update.$set.sortOrder])).toEqual([
    ["hidden-company", 1],
    ["shown-company", 2],
  ]);
});

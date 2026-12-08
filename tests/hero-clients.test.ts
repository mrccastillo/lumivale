import { describe, expect, test } from "vitest";

import {
  createHeroClient,
  deleteHeroClient,
  getHeroClients,
  updateHeroClientSortOrder,
} from "@/lib/hero-clients";

describe("hero clients repository", () => {
  test("creates, lists, and deletes hero clients", async () => {
    const db = createHeroClientsTestDb();

    const created = await createHeroClient(db, {
      clientName: " Northstar ",
      logoUrl: " https://example.com/northstar.svg ",
    });

    await expect(getHeroClients(db)).resolves.toEqual([
      expect.objectContaining({
        clientName: "Northstar",
        logoUrl: "https://example.com/northstar.svg",
      }),
    ]);

    await deleteHeroClient(db, created.id);

    await expect(getHeroClients(db)).resolves.toEqual([]);
  });

  test("requires client name and logo URL", async () => {
    const db = createHeroClientsTestDb();

    await expect(
      createHeroClient(db, {
        clientName: " ",
        logoUrl: "",
      }),
    ).rejects.toThrow("Client name and logo URL are required.");
  });

  test("lists existing clients using their saved sort order and defaults older records to zero", async () => {
    const db = createHeroClientsTestDb([{ _id: "legacy-client", clientName: "Legacy", logoUrl: "legacy.svg" }]);
    const client = await createHeroClient(db, { clientName: "Northstar", logoUrl: "northstar.svg" });

    await updateHeroClientSortOrder(db, client.id, 1);
    expect((await getHeroClients(db)).map(({ sortOrder }) => sortOrder)).toEqual([0, 1]);

    await updateHeroClientSortOrder(db, client.id, -1);
    expect((await getHeroClients(db)).map(({ id }) => id)).toEqual([client.id, "legacy-client"]);
    await expect(updateHeroClientSortOrder(db, client.id, 1.5)).rejects.toThrow("whole number");
  });
});

function createHeroClientsTestDb(documents: Record<string, unknown>[] = []) {
  return {
    collection() {
      return {
        async insertOne(document: Record<string, unknown>) {
          documents.push({
            ...document,
            _id: `hero-client-${documents.length + 1}`,
          });

          return { insertedId: documents[documents.length - 1]?._id };
        },
        find(query: Record<string, unknown> = {}) {
          const found = documents.filter((document) =>
            Object.entries(query).every(([key, value]) => document[key] === value),
          );

          return {
            sort() {
              return this;
            },
            async toArray() {
              return [...found].reverse();
            },
          };
        },
        async updateOne(query: Record<string, unknown>, update: { $set: Record<string, unknown> }) {
          const document = documents.find((entry) => entry._id === query._id);
          if (!document) return { matchedCount: 0 };
          Object.assign(document, update.$set);
          return { matchedCount: 1 };
        },
        async deleteOne(query: Record<string, unknown>) {
          const index = documents.findIndex((document) =>
            Object.entries(query).every(([key, value]) => document[key] === value),
          );

          if (index === -1) {
            return { deletedCount: 0 };
          }

          documents.splice(index, 1);
          return { deletedCount: 1 };
        },
      };
    },
  };
}

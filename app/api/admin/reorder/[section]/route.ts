import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { ObjectId, type AnyBulkWriteOperation, type Document } from "mongodb";
import { requireAdminAccess } from "@/lib/admin-auth";
import { checkStoryOrigin } from "@/lib/case-study-api";
import { getHeroClients } from "@/lib/hero-clients";
import { getMongoDb } from "@/lib/mongodb";
import { getReels } from "@/lib/reels";
import { getAdminServices } from "@/lib/services";
import { getAdminTestimonials } from "@/lib/testimonials";

const sections = {
  "hero-clients": { collection: "heroClients", list: getHeroClients },
  testimonials: { collection: "testimonials", list: getAdminTestimonials },
  reels: { collection: "reels", list: getReels },
  services: { collection: "services", list: getAdminServices },
} as const;

export async function POST(request: Request, { params }: { params: Promise<{ section: string }> }) {
  await requireAdminAccess();
  const rejected = checkStoryOrigin(request);
  if (rejected) return rejected;

  const { section } = await params;
  if (!Object.hasOwn(sections, section)) {
    return NextResponse.json({ error: "Unknown content section." }, { status: 404 });
  }
  const config = sections[section as keyof typeof sections];
  const body = await request.json().catch(() => null);
  const order: unknown = body?.order;
  if (!Array.isArray(order) || order.some((id) => typeof id !== "string") || new Set(order).size !== order.length) {
    return NextResponse.json({ error: "Provide each item once in the new order." }, { status: 400 });
  }

  try {
    const db = await getMongoDb();
    const entries = new Map((await config.list(db)).map((item) => [
      "slug" in item ? item.slug : item.id, item,
    ] as const));
    if (entries.size !== order.length || order.some((id) => !entries.has(id))) {
      return NextResponse.json({ error: "The list has changed. Refresh the page and try again." }, { status: 409 });
    }

    const updatedAt = new Date();
    const operations: AnyBulkWriteOperation<Document>[] = order.map((id, index) => {
      const item = entries.get(id)!;
      const $set = { sortOrder: index + 1, updatedAt };
      if ("slug" in item) {
        const { id: recordId, isDefault, sortOrder, updatedAt: previousUpdate, ...content } = item;
        void recordId; void isDefault; void sortOrder; void previousUpdate;
        return {
          updateOne: {
            filter: { slug: item.slug },
            update: item.isDefault ? { $set, $setOnInsert: content } : { $set },
            upsert: item.isDefault,
          },
        };
      }
      const filter = ObjectId.isValid(id) ? { _id: new ObjectId(id) } : { _id: id };
      return { updateOne: { filter, update: { $set } } };
    });

    if (operations.length) {
      const collection = db.collection<Document>(config.collection);
      try {
        await db.client.withSession((session) => session.withTransaction(async () => {
          const result = await collection.bulkWrite(operations, { session });
          if (result.matchedCount + result.upsertedCount !== operations.length) {
            throw new Error("The list changed during reordering.");
          }
        }));
      } catch (error) {
        // Standalone MongoDB instances do not support transactions.
        if (!(error && typeof error === "object" && "code" in error && error.code === 20)) throw error;
        const result = await collection.bulkWrite(operations);
        if (result.matchedCount + result.upsertedCount !== operations.length) {
          throw new Error("The list changed during reordering.");
        }
      }
    }

    revalidatePath(`/admin/${section}`);
    revalidatePath("/");
    if (section === "services") revalidatePath("/pricing");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Unable to save content order", error);
    return NextResponse.json({ error: "Could not save order. Refresh the page and try again." }, { status: 500 });
  }
}

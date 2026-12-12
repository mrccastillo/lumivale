import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

import { requireAdminAccess } from "@/lib/admin-auth";
import { uploadCoverImage } from "@/app/api/admin/blogs/upload-cover";
import {
  deleteHeroClient,
  parseHeroClientFormData,
  setHeroClientVisibility,
  updateHeroClient,
  updateHeroClientSortOrder,
} from "@/lib/hero-clients";
import { getMongoDb } from "@/lib/mongodb";

function redirectTo(path: string) {
  const response = NextResponse.redirect(new URL(path, "http://localhost"), 303);
  response.headers.set("location", path);

  return response;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireAdminAccess();
  const { id } = await params;
  const db = await getMongoDb();
  const formData = request.body ? await request.formData() : null;
  const action = formData?.get("action") ?? "remove";

  if (formData && (action === "save" || action === "show" || action === "hide")) {
    try {
      if (action === "save") {
        const logoUrl = await uploadCoverImage(formData.get("logoFile") as File | null);
        formData.set("logoUrl", logoUrl || "");
        // Visibility has its own action and may have changed since the edit form opened.
        const { showInHero, ...details } = parseHeroClientFormData(formData);
        void showInHero;
        await updateHeroClient(db, id, details);
      } else {
        await setHeroClientVisibility(db, id, action === "show");
      }
      revalidatePath("/");
      return redirectTo("/admin/hero-clients?status=saved");
    } catch (error) {
      const query = new URLSearchParams({
        error: error instanceof Error ? error.message : "Could not update client.",
      });
      if (action === "save") query.set("edit", id);
      return redirectTo(`/admin/hero-clients?${query}`);
    }
  }

  if (action === "save-order") {
    try {
      const input = formData?.get("sortOrder");
      const sortOrder = typeof input === "string" && input.trim() ? Number(input) : NaN;
      await updateHeroClientSortOrder(db, id, sortOrder);
      revalidatePath("/");
      return redirectTo("/admin/hero-clients?status=order-saved");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save sort order.";
      return redirectTo(`/admin/hero-clients?${new URLSearchParams({ error: message })}`);
    }
  }

  if (action !== "remove") {
    return redirectTo("/admin/hero-clients?error=Unknown+hero+client+action.");
  }

  try {
    await deleteHeroClient(db, id);
  } catch {
    return redirectTo("/admin/hero-clients?error=Could+not+remove+hero+client.");
  }

  revalidatePath("/");
  return redirectTo("/admin/hero-clients?status=removed");
}

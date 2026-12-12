import { ObjectId, type Filter } from "mongodb";

export type HeroClient = {
  id: string;
  clientName: string;
  logoUrl: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
} & HeroClientDetails;

type HeroClientDetails = {
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  showInHero?: boolean;
};

export type HeroClientInput = {
  clientName: string;
  logoUrl: string;
} & HeroClientDetails;

type HeroClientDocument = Omit<HeroClient, "id" | "sortOrder"> & {
  _id: ObjectId | string;
  sortOrder?: number;
};

type HeroClientsDb = {
  collection: (name: string) => unknown;
};

const COLLECTION = "heroClients";

export const defaultHeroClients: HeroClientInput[] = [
  { clientName: "Reddit", logoUrl: "" },
  { clientName: "Quora", logoUrl: "" },
  { clientName: "X", logoUrl: "" },
  { clientName: "TikTok", logoUrl: "" },
  { clientName: "LinkedIn", logoUrl: "" },
];

function collection(db: HeroClientsDb) {
  return db.collection(COLLECTION) as {
    deleteOne(
      query: Filter<HeroClientDocument> | Record<string, unknown>,
    ): Promise<{ deletedCount: number }>;
    find(query?: Record<string, unknown>): {
      sort(sortSpec: Record<string, 1 | -1>): {
        toArray(): Promise<HeroClientDocument[]>;
      };
    };
    insertOne(document: HeroClientDocument): Promise<{ insertedId: unknown }>;
    updateOne(
      query: Filter<HeroClientDocument>,
      update: { $set: Partial<HeroClient> },
    ): Promise<{ matchedCount: number }>;
  };
}

function toHeroClient(document: HeroClientDocument): HeroClient {
  const { contactName, contactEmail, contactPhone, showInHero } = document;
  return {
    ...normalizeDetails({ contactName, contactEmail, contactPhone, showInHero }),
    clientName: document.clientName,
    createdAt: document.createdAt,
    id: String(document._id),
    logoUrl: document.logoUrl,
    sortOrder: document.sortOrder ?? 0,
    updatedAt: document.updatedAt,
  };
}

function normalizeDetails(input: HeroClientDetails): HeroClientDetails {
  return {
    ...(input.contactName !== undefined && { contactName: input.contactName.trim() }),
    ...(input.contactEmail !== undefined && { contactEmail: input.contactEmail.trim() }),
    ...(input.contactPhone !== undefined && { contactPhone: input.contactPhone.trim() }),
    ...(input.showInHero !== undefined && { showInHero: input.showInHero }),
  };
}

function idFilter(id: string): Filter<HeroClientDocument> {
  return ObjectId.isValid(id)
    ? ({ _id: new ObjectId(id) } as Filter<HeroClientDocument>)
    : ({ _id: id } as Filter<HeroClientDocument>);
}

function normalizeInput(input: HeroClientInput): HeroClientInput {
  return {
    ...normalizeDetails(input),
    clientName: input.clientName.trim(),
    logoUrl: input.logoUrl.trim(),
  };
}

function validateContactDetails(input: HeroClientDetails) {
  if (input.contactEmail && !/^[^\s@]+@[^\s@]+$/.test(input.contactEmail)) {
    throw new Error("Enter a valid contact email.");
  }
}

export function parseHeroClientFormData(formData: FormData): HeroClientInput {
  return normalizeInput({
    clientName: String(formData.get("clientName") ?? ""),
    logoUrl: String(formData.get("logoUrl") ?? ""),
    contactName: String(formData.get("contactName") ?? ""),
    contactEmail: String(formData.get("contactEmail") ?? ""),
    contactPhone: String(formData.get("contactPhone") ?? ""),
    showInHero: formData.get("showInHero") === "on",
  });
}

export async function updateHeroClient(db: HeroClientsDb, id: string, input: HeroClientInput) {
  const normalized = normalizeInput(input);
  if (!normalized.clientName) throw new Error("Company name is required.");
  validateContactDetails(normalized);
  const { logoUrl, ...details } = normalized;
  const result = await collection(db).updateOne(
    idFilter(id),
    { $set: { ...details, ...(logoUrl && { logoUrl }), updatedAt: new Date() } },
  );
  if (!result.matchedCount) throw new Error("Client not found.");
}

export async function setHeroClientVisibility(db: HeroClientsDb, id: string, showInHero: boolean) {
  const result = await collection(db).updateOne(
    idFilter(id),
    { $set: { showInHero, updatedAt: new Date() } },
  );
  if (!result.matchedCount) throw new Error("Client not found.");
}

export async function getHeroClients(db: HeroClientsDb) {
  const clients = await collection(db).find({}).sort({ createdAt: -1, _id: 1 }).toArray();

  return clients.map(toHeroClient).sort((left, right) => left.sortOrder - right.sortOrder);
}

export async function createHeroClient(db: HeroClientsDb, input: HeroClientInput) {
  const normalized = normalizeInput(input);

  if (!normalized.clientName || !normalized.logoUrl) {
    throw new Error("Client name and logo URL are required.");
  }
  validateContactDetails(normalized);

  const now = new Date();
  const result = await collection(db).insertOne({
    _id: new ObjectId(),
    ...normalized,
    sortOrder: 0,
    createdAt: now,
    updatedAt: now,
  });

  return {
    ...normalized,
    createdAt: now,
    id: String(result.insertedId),
    sortOrder: 0,
    updatedAt: now,
  };
}

export async function updateHeroClientSortOrder(db: HeroClientsDb, id: string, sortOrder: number) {
  if (!Number.isSafeInteger(sortOrder)) {
    throw new Error("Sort order must be a whole number.");
  }

  const result = await collection(db).updateOne(
    idFilter(id),
    { $set: { sortOrder, updatedAt: new Date() } },
  );

  if (result.matchedCount !== 1) {
    throw new Error("Hero client not found.");
  }
}

export async function deleteHeroClient(db: HeroClientsDb, id: string) {
  const result = await collection(db).deleteOne(idFilter(id));

  if (result.deletedCount === 0) {
    throw new Error("Hero client not found.");
  }
}

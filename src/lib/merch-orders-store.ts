import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";

export type MerchOrder = {
  id: string;
  shopifyOrderId: string | null;
  orderNumber: string | null;
  email: string | null;
  total: string | null;
  currency: string | null;
  lineItems: Array<{ title: string; quantity: number; sku?: string | null }>;
  financialStatus: string | null;
  createdAt: string;
  rawSource: "shopify-webhook" | "manual";
};

type OrdersFile = { orders: MerchOrder[] };

const LOCAL_PATH = path.join(process.cwd(), "data", "merch-orders.json");
const TMP_PATH = path.join("/tmp", "tbl-merch-orders.json");

function resolvePath(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) return TMP_PATH;
  return LOCAL_PATH;
}

async function readStore(): Promise<OrdersFile> {
  for (const filePath of [resolvePath(), LOCAL_PATH, TMP_PATH]) {
    try {
      const raw = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(raw) as OrdersFile;
      return { orders: Array.isArray(parsed.orders) ? parsed.orders : [] };
    } catch {
      /* try next */
    }
  }
  return { orders: [] };
}

async function writeStore(store: OrdersFile): Promise<void> {
  const primary = resolvePath();
  try {
    await fs.mkdir(path.dirname(primary), { recursive: true });
    await fs.writeFile(primary, JSON.stringify(store, null, 2), "utf8");
  } catch (error) {
    if (primary !== TMP_PATH) {
      await fs.mkdir(path.dirname(TMP_PATH), { recursive: true });
      await fs.writeFile(TMP_PATH, JSON.stringify(store, null, 2), "utf8");
      console.warn("[merch-orders] wrote /tmp fallback", error);
      return;
    }
    throw error;
  }
}

export async function recordMerchOrder(
  input: Omit<MerchOrder, "id" | "createdAt"> & { createdAt?: string },
): Promise<MerchOrder> {
  const store = await readStore();
  if (input.shopifyOrderId) {
    const existing = store.orders.find((o) => o.shopifyOrderId === input.shopifyOrderId);
    if (existing) return existing;
  }
  const order: MerchOrder = {
    id: `mo_${randomBytes(6).toString("hex")}`,
    createdAt: input.createdAt ?? new Date().toISOString(),
    shopifyOrderId: input.shopifyOrderId,
    orderNumber: input.orderNumber,
    email: input.email,
    total: input.total,
    currency: input.currency,
    lineItems: input.lineItems,
    financialStatus: input.financialStatus,
    rawSource: input.rawSource,
  };
  store.orders.unshift(order);
  store.orders = store.orders.slice(0, 200);
  await writeStore(store);
  return order;
}

export async function listMerchOrders(limit = 50): Promise<MerchOrder[]> {
  const store = await readStore();
  return store.orders.slice(0, Math.max(1, Math.min(limit, 200)));
}

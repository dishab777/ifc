import { NextRequest, NextResponse } from "next/server";
import { listProducts } from "@/lib/catalogue";

function numberParam(value: string | null) { if (value === null || value.trim() === "") return undefined; const number = Number(value); return Number.isFinite(number) ? number : undefined; }

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  try {
    return NextResponse.json(await listProducts({
      q: q.get("q") || undefined, primary: q.get("primary") || undefined, category: q.get("category") || undefined, brand: q.get("brand") || undefined,
      min: numberParam(q.get("min")), max: numberParam(q.get("max")), stock: q.get("stock") === "ready" || q.get("stock") === "out" ? q.get("stock") as "ready" | "out" : undefined,
      new: q.get("new") === "true", sort: q.get("sort") || undefined, page: numberParam(q.get("page")), limit: numberParam(q.get("limit")), includeTotal: q.get("includeTotal") !== "false",
    }));
  } catch { return NextResponse.json({ error: "Catalogue temporarily unavailable" }, { status: 503 }); }
}

import type { NextRequest } from "next/server";
import { androidReturn } from "../../fallback";

export function GET(req: NextRequest) {
  return androidReturn(req, "management");
}

import type { NextRequest } from "next/server";
import { androidFallback } from "../fallback";

export function GET(req: NextRequest) {
  return androidFallback(req, "management");
}

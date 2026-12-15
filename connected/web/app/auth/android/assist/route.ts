import { androidFallback } from "../fallback";

export function GET() {
  return androidFallback(false);
}

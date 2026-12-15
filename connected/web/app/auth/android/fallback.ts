import { status } from "../flow";

// If Android has not associated the verified link with its app, remove the
// native authorization code from the browser URL before offering a retry.
export function androidFallback(management: boolean) {
  return status("app-link", management);
}

# Physical Android acceptance checklist · 1.1.1

Use one Android phone. Allow 35–45 minutes. These checks have not been performed on the founder’s phone. Record the model, Android version, battery saver state, app version, local time and pass or fail per row. Keep coordinates, verification codes and customer information out of screenshots and bug reports.

## Before you begin

1. Install the two signed 1.1.1 APKs from the handover. In Files open each APK. If Android requires permission to install from Files, grant it only while installing, then revoke it. Keep Play Protect enabled. Keep v1.1 installed if needed. Long-press each icon and check App info for 1.1.1.
2. In your authenticator add the Admin Test setup key manually. Choose time-based, six digits and 30 seconds. Enable automatic time on Android. Sign in to **LL Management** with Admin Test, its password and the current code. If a code has already been used, wait for the next one.
3. In **LongLiv Assist** sign in as Day Care Helper Test. In Profile review the offer and agreement. Use synthetic details only. Accept the agreement. In LL Management → Team locate the same provider code and approve for testing only. Never submit real identity documents.
4. Switch back to Assist. Refresh, add a future availability window and open Home. Use only a consenting tester in a safe location away from home. Never test while driving. Manager accounts can see the newest shared position. Skip GPS tests if you cannot safely share your position. Approval and shifts create audit history.

## Run each check

| Check | Action | Expected result |
|---|---|---|
| No consent | Start without location. Switch to Management → Live. | Provider is available. No GPS position or tracking notification appears. End this shift. |
| No permission | Select the GPS option and decline the location or notification prompt. | No new GPS sharing. The app explains which permissions are needed. |
| Authorised start | With Assist visible select the GPS option again, confirm, allow precise location while in use and enable notifications. If Android suppressed the prompt use Settings → Apps → LongLiv Assist → Permissions. | A persistent, visible shift notification appears. Check Android’s location indicator. If the notification is absent, end the shift immediately. |
| Fresh fixes | With a clear sky view wait for a real GPS fix. Open Management → Live. Record only times. Check twice more over 2–3 minutes. | New timestamps, accuracy and provider code agree with the test. The request interval is 30 seconds. Android and satellite reception affect delivery. |
| Minimized | Press Home and keep Assist minimized while you use Management. | Updates continue only with consent and a visible notification. |
| Locked | Lock for two minutes, unlock and refresh Management. | A timestamp falls in the locked interval. If uncertain, repeat in a safe outdoor location. Record power restrictions. |
| Offline and stale | After a fresh fix disable Wi-Fi and mobile data for over five minutes. Reconnect and open Live. | The service should stop collecting when it cannot confirm the shift. The app must not replay a queued route. After refresh any retained point older than five minutes must be marked stale or removed. A disconnected phone cannot instantly tell the server to close the shift. End the shift after reconnecting. |
| Permission withdrawal | Start a new authorised shift. In Android settings deny location access. | Android may kill the process. Check the notification disappears and the server receives no further fixes. Reopen Assist and end any remaining shift. Restoring permission alone must not restart sharing. |
| Notification stop | Start again with consent, then tap the active sharing notification. | Sharing stops. Refresh Management. The connected shift closes and its point disappears. |
| End shift | Start again, use Withdraw consent and end shift. | Notification ends, provider becomes offline, position disappears. Check again after two minutes. |
| Logout and revoke | Repeat once with Log out and once with Sign out everywhere. | No new fixes, notification disappears and a fresh login is required. On another session of the same test user, refresh to check revocation. |
| Session expiry | Allow a new shift to cross the end of the one-hour public session. | Sharing stops on failed authorization. Sign in again and close any remaining shift. No background restart is permitted. |
| Language | Switch to ਪੰਜਾਬੀ before starting a shift and repeat notification and stop checks. | Confirm consent, actions and active notification are understandable. Note any untranslated text without including private data. |

If any point continues updating after withdrawal, disable location for Assist, force-stop the app and stop testing. Record times and the non-sensitive provider code. Use the web provider session to end the shift if needed. A previously cached screen is not proof of a fresh GPS event.

## Finish

End all shifts, sign out of both apps, withdraw any temporary install permission and return Android settings to their original values. Remove setup text files from shared Downloads after securely provisioning the authenticator. Keep the authenticator entry itself.

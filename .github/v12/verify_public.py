"""Verify the deployed public, login and management boundaries using a fresh CI runner."""
import json
import secrets
from urllib import error, request
from urllib.parse import parse_qs, urlparse

ORIGIN = "https://longliv-assist-v12.vercel.app"


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


client = request.build_opener(NoRedirect())


def open_request(path, body=None, headers=None):
    url = path if path.startswith("https://") else ORIGIN + path
    try:
        with client.open(request.Request(url, data=body, headers=headers or {}), timeout=25) as res:
            return res.status, res.headers, res.read()
    except error.HTTPError as res:
        return res.code, res.headers, res.read()


def call(body, token=None):
    headers = {"Content-Type": "application/json"}
    if token is not None:
        headers["Authorization"] = "Bearer " + token
    return open_request("/api", json.dumps(body).encode(), headers)


for path in ("/", "/management"):
    code, headers, _ = open_request(path)
    assert code == 200 and all(name in headers for name in (
        "Content-Security-Policy", "Strict-Transport-Security",
        "X-Content-Type-Options", "X-Frame-Options",
    ))

for token in (None, "invalid-staging-token"):
    code, headers, _ = call({"op": "read", "management": True}, token)
    assert code == 401 and headers.get("Cache-Control") == "no-store"
print("PASS hosted public routes, headers and protected management boundary", flush=True)

code, headers, _ = open_request("/auth/start", b"workspace=management", {
    "Content-Type": "application/x-www-form-urlencoded", "Origin": ORIGIN,
})
assert code == 303
redirect = urlparse(headers["Location"])
query = parse_qs(redirect.query)
assert redirect.hostname == "pwlusueiytnuvzmkfimt.supabase.co"
assert query["provider"] == ["google"] and query["code_challenge_method"] == ["s256"]
assert query["redirect_to"] == [ORIGIN + "/auth/callback"]
cookie = headers["Set-Cookie"].lower()
assert "httponly" in cookie and "secure" in cookie
code, headers, _ = open_request(redirect.geturl())
assert code in (302, 303, 307) and urlparse(headers["Location"]).hostname == "accounts.google.com"
print("PASS hosted exact Google callback, PKCE and protected cookie", flush=True)

password = {"op": "login", "d": {
    "email": "v120-ci-rate-" + secrets.token_hex(8) + "@longliv.test",
    "password": "intentionally invalid",
}}
for count in range(1, 7):
    code, headers, _ = call(password)
    assert code == (401 if count <= 5 else 429), f"Attempt {count}: HTTP {code}"
assert 0 < int(headers["Retry-After"]) <= 900
print("PASS five rejected sign-in attempts and sixth-request lockout within 15 minutes", flush=True)

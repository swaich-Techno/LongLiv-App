export default {
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: Object.entries({
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "SAMEORIGIN",
          "Referrer-Policy": "no-referrer",
          "Permissions-Policy": "geolocation=(), camera=(), microphone=()",
          "Content-Security-Policy":
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; img-src 'self' data: https://tile.openstreetmap.org; base-uri 'self'; form-action 'self'",
        }).map(([key, value]) => ({ key, value })),
      },
    ];
  },
};

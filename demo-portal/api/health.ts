export default function GET(): Response {
  return Response.json({
    ok: true,
    service: 'longliv-demo-portal',
    version: '0.4.0',
    paymentProvider: 'simulation',
    time: new Date().toISOString(),
  }, { headers: { 'Cache-Control': 'no-store' } });
}

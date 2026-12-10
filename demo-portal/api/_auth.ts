import { timingSafeEqual } from 'node:crypto';

function equal(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isAuthorized(request: Request): boolean {
  const expected = process.env.DEMO_ACCESS_TOKEN;
  if (!expected) return false; // Fail closed until Vercel env configuration exists.
  const authorization = request.headers.get('authorization') ?? '';
  if (authorization.startsWith('Bearer ')) return equal(authorization.slice(7), expected);
  if (authorization.startsWith('Basic ')) {
    try {
      const [username, password] = Buffer.from(authorization.slice(6), 'base64').toString('utf8').split(':', 2);
      return username === 'demo' && typeof password === 'string' && equal(password, expected);
    } catch {
      return false;
    }
  }
  return false;
}

export function unauthorized(): Response {
  return Response.json(
    { error: 'unauthorized', hint: 'Use Basic username demo or a Bearer token.' },
    { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="LongLiv demo", charset="UTF-8"' } },
  );
}

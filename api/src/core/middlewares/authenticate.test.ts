import { describe, expect, it } from 'vitest';
import { SignJWT } from 'jose';
import type { AuthUser } from '../http/AuthUser.js';
import { Authenticator, type IProfileLookup } from './authenticate.js';

const secret = 'super-secret-jwt-token-with-at-least-32-characters';
const supabaseUrl = 'http://localhost:54321';
const citra: AuthUser = {
  id: '00000000-0000-4000-8000-0000000000c1',
  email: 'student.citra@sg.test',
  fullName: 'Citra Dewi',
  role: 'student',
  preferredLocale: null,
};
const profiles: IProfileLookup = { findCaller: async (id) => (id === citra.id ? citra : null) };
const auth = new Authenticator({ supabaseUrl, jwtSecret: secret }, profiles);

function token(claims: { sub?: string; aud?: string; iss?: string; exp?: string } = {}) {
  return new SignJWT({ user_metadata: { role: 'admin' } }) // users can edit metadata; it must be ignored
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub ?? citra.id)
    .setAudience(claims.aud ?? 'authenticated')
    .setIssuer(claims.iss ?? `${supabaseUrl}/auth/v1`)
    .setExpirationTime(claims.exp ?? '1h')
    .sign(new TextEncoder().encode(secret));
}

describe('Authenticator', () => {
  it('loads the role from the profile, not from user_metadata', async () => {
    expect((await auth.verify(await token())).role).toBe('student');
  });

  it.each([
    ['wrong audience', { aud: 'anon' }],
    ['wrong issuer', { iss: 'https://evil.example/auth/v1' }],
    ['expired', { exp: '-1m' }],
    ['no profile', { sub: '00000000-0000-4000-8000-000000000999' }],
  ])('refuses a token with %s', async (_label, claims) => {
    await expect(auth.verify(await token(claims))).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('refuses a token signed with another secret', async () => {
    const forged = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(citra.id)
      .setAudience('authenticated')
      .setIssuer(`${supabaseUrl}/auth/v1`)
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('another-secret-another-secret-another-secret'));
    await expect(auth.verify(forged)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});

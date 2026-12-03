import type { RequestHandler } from 'express';
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { AuthUser } from '../http/AuthUser.js';
import { UnauthenticatedError } from '../errors/AppError.js';

export interface IProfileLookup {
  /** Returns the caller's profile, or null when the account has none. */
  findCaller(userId: string): Promise<AuthUser | null>;
}

export interface AuthenticatorOptions {
  supabaseUrl: string;
  /** HS256 secret for legacy projects; asymmetric projects are verified through JWKS. */
  jwtSecret: string;
}

/** Verifies the Supabase access token and loads the caller's role from app.profiles. */
export class Authenticator {
  private readonly issuer: string;
  private readonly jwks: JWTVerifyGetKey;
  private readonly secret: Uint8Array | undefined;

  constructor(
    options: AuthenticatorOptions,
    private readonly profiles: IProfileLookup,
  ) {
    this.issuer = `${options.supabaseUrl.replace(/\/$/, '')}/auth/v1`;
    this.jwks = createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`));
    this.secret = options.jwtSecret ? new TextEncoder().encode(options.jwtSecret) : undefined;
  }

  async verify(token: string): Promise<AuthUser> {
    let sub: string | undefined;
    try {
      const { alg } = decodeProtectedHeader(token);
      const options = { issuer: this.issuer, audience: 'authenticated' };
      const { payload } =
        alg === 'HS256' && this.secret
          ? await jwtVerify(token, this.secret, options)
          : await jwtVerify(token, this.jwks, options);
      sub = payload.sub;
    } catch {
      throw new UnauthenticatedError();
    }
    if (!sub) throw new UnauthenticatedError();
    const user = await this.profiles.findCaller(sub);
    if (!user) throw new UnauthenticatedError('This account has no access to Star Generation Classes.');
    return user;
  }

  readonly middleware: RequestHandler = async (req, _res, next) => {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
    if (!token) return next(new UnauthenticatedError());
    req.user = await this.verify(token);
    next();
  };
}

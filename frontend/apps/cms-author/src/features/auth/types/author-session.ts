/** Spring Session cookie (e.g. SESSION=...) stored in encrypted NextAuth session; BFF forwards to Author API. */
export interface AuthorServerSession {
  sessionCookie: string;
  /** Login id (cms_user.userid) */
  userId: string;
  /** Display name from Author API field displayName */
  displayName: string;
  role: string;
  /** True after temp-password login until password change */
  mustChangePassword?: boolean;
}

/** POST /api/auth/login response data */
export interface AuthorLoginProfile {
  userId: string;
  displayName: string;
  role: string;
  roleId?: string;
  mustChangePassword?: boolean;
}

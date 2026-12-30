import NextAuth from 'next-auth';

import { authConfig } from '@/features/auth/lib/config/next-auth';

export const { handlers, signIn, signOut, auth } = NextAuth(authConfig);

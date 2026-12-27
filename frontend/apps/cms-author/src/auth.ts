import NextAuth from 'next-auth';

import { authConfig } from '@/features/auth/config/nextAuth';

export const { handlers, signIn, signOut, auth } = NextAuth(authConfig);

import { type NextRequest } from 'next/server';

import {
  getBrandingFile,
  postBrandingFile,
} from '@/features/site/branding/services/branding';
import { proxyAuthorDelete } from '@/shared/server/proxy-author-delete';

export async function GET(req: NextRequest) {
  return getBrandingFile('favicon', req);
}

export async function POST(req: NextRequest) {
  return postBrandingFile('favicon', req);
}

export async function DELETE(req: NextRequest) {
  return proxyAuthorDelete('/api/admin/site/branding/favicon', req);
}

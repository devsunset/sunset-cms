import { notFound } from 'next/navigation';

type AdminPlaceholderPageProps = Readonly<{
  params: Promise<{
    slug: string[];
  }>;
}>;


export default async function AdminPlaceholderPage(_: AdminPlaceholderPageProps) {
  notFound();
}

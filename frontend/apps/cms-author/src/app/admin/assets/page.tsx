import { redirect } from 'next/navigation';

export default function AssetsRootPage() {
  redirect('/admin/assets/list');
}

import { redirect } from 'next/navigation';

/**
 * 자산 분류 관리: 백엔드에 분류 CRUD API가 없어(AssetController에 categories
 * 엔드포인트 없음) 메뉴에서 제외했다. 직접 접근 시 자산 목록으로 보낸다.
 * 분류는 자산 목록의 태그·그룹으로 관리한다.
 */
export default function AssetCategoriesManagePage() {
  redirect('/admin/assets/list');
}

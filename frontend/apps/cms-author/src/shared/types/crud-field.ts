export type CrudField = Readonly<{
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'checkbox' | 'select';
  required?: boolean;
  options?: readonly Readonly<{ value: string; label: string }>[];
}>;


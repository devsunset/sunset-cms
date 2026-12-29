import { z } from 'zod';

/** 로그인 ID: 영문·숫자·._- 만 */
const USER_ID_REGEX = /^[a-zA-Z0-9._-]+$/;

/** 표시명: 글자·숫자·공백·일부 기호(이름 등) */
const DISPLAY_NAME_REGEX = /^[\p{L}\p{N}\s._'-]*$/u;

/** 전화: 숫자, +, 공백, 하이픈, 괄호, 점(국제 형식) */
const PHONE_CHARS_REGEX = /^[+0-9\s().-]*$/;

function countDigits(s: string): number {
  return (s.match(/\d/g) ?? []).length;
}

export const publicAccountRequestFormSchema = z
  .object({
    requestedUserid: z
      .string()
      .trim()
      .min(1, '사용자ID를 입력하세요')
      .max(50, '사용자ID는 50자 이하여야 합니다')
      .regex(
        USER_ID_REGEX,
        '사용자ID는 영문, 숫자, . _ - 만 사용할 수 있습니다',
      ),
    username: z
      .string()
      .trim()
      .min(1, '사용자명을 입력하세요')
      .max(100, '사용자명은 100자 이하여야 합니다')
      .regex(
        DISPLAY_NAME_REGEX,
        "사용자명은 글자, 숫자, 공백, . _ ' - 만 사용할 수 있습니다",
      ),
    email: z
      .string()
      .trim()
      .min(1, '이메일을 입력하세요')
      .max(255, '이메일이 너무 깁니다')
      .email('이메일 형식이 올바르지 않습니다'),
    phone: z
      .string()
      .trim()
      .min(1, '전화번호를 입력하세요')
      .max(50, '전화번호는 50자 이하여야 합니다')
      .regex(
        PHONE_CHARS_REGEX,
        '전화번호는 숫자와 + - ( ) 공백 . 만 입력할 수 있습니다',
      )
      .refine(
        (v) => countDigits(v) >= 8,
        '전화번호는 숫자 8자리 이상이어야 합니다',
      )
      .refine((v) => countDigits(v) <= 15, '전화번호 자릿수를 확인하세요'),
    reason: z
      .string()
      .trim()
      .min(1, '신청 사유를 입력하세요')
      .max(2000, '신청 사유는 2000자 이하여야 합니다')
      .refine(
        (v) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v),
        '신청 사유에 사용할 수 없는 문자가 포함되어 있습니다',
      ),
    roleId: z
      .string()
      .trim()
      .min(1, '역할을 선택하세요')
      .max(50, '역할 ID가 너무 깁니다'),
    /** 0 = 미지정 */
    departmentId: z.number().int().min(0),
    validFrom: z.string().trim().min(1, '계정 유효 시작은 필수입니다.'),
    validUntil: z.string().trim().min(1, '계정 유효 종료는 필수입니다.'),
    groupIds: z.array(z.number().int().positive()),
    defaultGroupId: z.number().int().positive().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.groupIds.length > 0 && data.defaultGroupId == null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: '기본 그룹을 선택하세요.',
        path: ['defaultGroupId'],
      });
    }
    if (
      data.groupIds.length > 0 &&
      data.defaultGroupId != null &&
      !data.groupIds.includes(data.defaultGroupId)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: '기본 그룹은 선택한 그룹 중에서 지정하세요.',
        path: ['defaultGroupId'],
      });
    }
  });

export type PublicAccountRequestFormValues = z.infer<
  typeof publicAccountRequestFormSchema
>;

/** 입력 중 허용 문자만 남김 (전화번호) */
export function sanitizePhoneInput(raw: string): string {
  return raw.replaceAll(/[^+0-9\s().-]/g, '');
}

/** 입력 중 허용 문자만 남김 (사용자 ID) */
export function sanitizeUserIdInput(raw: string): string {
  return raw.replaceAll(/[^a-zA-Z0-9._-]/g, '');
}

import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
    /** 스튜디오 블록 등 패키지 소스의 Tailwind 유틸이 빌드 CSS에 포함되도록 (누락 시 레이아웃·썸네일 스타일 전부 미적용) */
    '../../packages/cms-blocks/src/**/*.{ts,tsx}',
    '../../packages/cms-pages/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        /* 관리자 팔레트: 뉴트럴 저채도 + primary 잉크.
           sky/indigo/violet 등 원색 계열은 폐지하고 잉크/뉴트럴로 재매핑해(blue는 링크·포커스 전용)
           기존 유틸 클래스가 남아 있어도 무지개가 나오지 않게 한다.
           선셋 앰버는 로고·활성 인디케이터·차트 강조 1곳만 쓴다. */
        white: '#FFFFFF',
        slate: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#71717A',600:'#52525B',700:'#3F3F46',800:'#27272A',900:'#18181B',950:'#09090B'},
        gray: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#71717A',600:'#52525B',700:'#3F3F46',800:'#27272A',900:'#18181B',950:'#09090B'},
        zinc: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#71717A',600:'#52525B',700:'#3F3F46',800:'#27272A',900:'#18181B',950:'#09090B'},
        neutral: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#71717A',600:'#52525B',700:'#3F3F46',800:'#27272A',900:'#18181B',950:'#09090B'},
        stone: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#71717A',600:'#52525B',700:'#3F3F46',800:'#27272A',900:'#18181B',950:'#09090B'},
        blue: {50:'#DDF4FF',100:'#B6E3FF',200:'#80CCFF',300:'#54AEFF',400:'#218BFF',500:'#0969DA',600:'#0550AE',700:'#033D8B',800:'#0A3069',900:'#002155',950:'#0D1117'},
        sky: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#52525B',600:'#3F3F46',700:'#27272A',800:'#18181B',900:'#101012',950:'#09090B'},
        indigo: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#52525B',600:'#3F3F46',700:'#27272A',800:'#18181B',900:'#101012',950:'#09090B'},
        violet: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#52525B',600:'#3F3F46',700:'#27272A',800:'#18181B',900:'#101012',950:'#09090B'},
        purple: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#52525B',600:'#3F3F46',700:'#27272A',800:'#18181B',900:'#101012',950:'#09090B'},
        fuchsia: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#52525B',600:'#3F3F46',700:'#27272A',800:'#18181B',900:'#101012',950:'#09090B'},
        pink: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#52525B',600:'#3F3F46',700:'#27272A',800:'#18181B',900:'#101012',950:'#09090B'},
        rose: {50:'#FBF4F3',100:'#F6E4E1',200:'#EDC8C2',300:'#DEA39A',400:'#C97A6E',500:'#B35547',600:'#9A4236',700:'#7E372D',800:'#5F2B23',900:'#42201A',950:'#2A130E'},
        red: {50:'#FBF4F3',100:'#F6E4E1',200:'#EDC8C2',300:'#DEA39A',400:'#C97A6E',500:'#B35547',600:'#9A4236',700:'#7E372D',800:'#5F2B23',900:'#42201A',950:'#2A130E'},
        cyan: {50:'#FAFAFA',100:'#F4F4F5',200:'#E4E4E7',300:'#D4D4D8',400:'#A1A1AA',500:'#71717A',600:'#52525B',700:'#3F3F46',800:'#27272A',900:'#18181B',950:'#09090B'},
        teal: {50:'#F4F6F4',100:'#E6EBE6',200:'#CBD8CC',300:'#A7BCA9',400:'#7E9A82',500:'#5C7A61',600:'#48614D',700:'#3A4E3E',800:'#2C3B2F',900:'#1E2A20',950:'#121A13'},
        emerald: {50:'#F4F6F4',100:'#E6EBE6',200:'#CBD8CC',300:'#A7BCA9',400:'#7E9A82',500:'#5C7A61',600:'#48614D',700:'#3A4E3E',800:'#2C3B2F',900:'#1E2A20',950:'#121A13'},
        green: {50:'#F4F6F4',100:'#E6EBE6',200:'#CBD8CC',300:'#A7BCA9',400:'#7E9A82',500:'#5C7A61',600:'#48614D',700:'#3A4E3E',800:'#2C3B2F',900:'#1E2A20',950:'#121A13'},
        lime: {50:'#F4F6F4',100:'#E6EBE6',200:'#CBD8CC',300:'#A7BCA9',400:'#7E9A82',500:'#5C7A61',600:'#48614D',700:'#3A4E3E',800:'#2C3B2F',900:'#1E2A20',950:'#121A13'},
        amber: {50:'#FDF6E9',100:'#FAEBC8',200:'#F5D48E',300:'#EDB954',400:'#E29E28',500:'#D98A12',600:'#B96F0D',700:'#96580F',800:'#6E4210',900:'#4A2D0C',950:'#2E1B06'},
        orange: {50:'#FDF6E9',100:'#FAEBC8',200:'#F5D48E',300:'#EDB954',400:'#E29E28',500:'#D98A12',600:'#B96F0D',700:'#96580F',800:'#6E4210',900:'#4A2D0C',950:'#2E1B06'},
        yellow: {50:'#FDF6E9',100:'#FAEBC8',200:'#F5D48E',300:'#EDB954',400:'#E29E28',500:'#D98A12',600:'#B96F0D',700:'#96580F',800:'#6E4210',900:'#4A2D0C',950:'#2E1B06'},
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        xl: 'calc(var(--radius) + 2px)',
        '2xl': 'calc(var(--radius) + 4px)',
      },
      fontFamily: {
        sans: ['Pretendard Variable','Pretendard','-apple-system','BlinkMacSystemFont','Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR','sans-serif'],
      },
      boxShadow: {
        sm: '0 1px 2px hsl(var(--sunset-shadow) / 0.07), 0 1px 3px hsl(var(--sunset-shadow) / 0.05)',
        DEFAULT: '0 2px 6px hsl(var(--sunset-shadow) / 0.08), 0 1px 2px hsl(var(--sunset-shadow) / 0.06)',
        md: '0 6px 16px -4px hsl(var(--sunset-shadow) / 0.14), 0 2px 6px hsl(var(--sunset-shadow) / 0.07)',
        lg: '0 16px 36px -10px hsl(var(--sunset-shadow) / 0.22), 0 4px 12px hsl(var(--sunset-shadow) / 0.08)',
        xl: '0 24px 48px -12px hsl(var(--sunset-shadow) / 0.28)',
      },
    },
  },
  plugins: [],
};
export default config;

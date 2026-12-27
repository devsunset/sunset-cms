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
        /* Sunset "Dusk Ledger" 팔레트 매핑: 기존 slate/blue 유틸을 새 브랜드 색으로 재해석 */
        white: '#FFFDF8',
        slate: {50:'#F7F2E9',100:'#EFE7D8',200:'#E2D6BF',300:'#C9BBA0',400:'#A6957A',500:'#7E6F58',600:'#5D5142',700:'#333D55',800:'#1D2740',900:'#131C30',950:'#0B1120'},
        gray: {50:'#F7F2E9',100:'#EFE7D8',200:'#E2D6BF',300:'#C9BBA0',400:'#A6957A',500:'#7E6F58',600:'#5D5142',700:'#333D55',800:'#1D2740',900:'#131C30',950:'#0B1120'},
        zinc: {50:'#F7F2E9',100:'#EFE7D8',200:'#E2D6BF',300:'#C9BBA0',400:'#A6957A',500:'#7E6F58',600:'#5D5142',700:'#333D55',800:'#1D2740',900:'#131C30',950:'#0B1120'},
        blue: {50:'#FDF0E2',100:'#FBE1C6',200:'#F6C48F',300:'#EEA35C',400:'#E67E33',500:'#D95F1E',600:'#BE4B14',700:'#9A3C12',800:'#7C3214',900:'#652B13',950:'#3A1708'},
        sky: {50:'#FDF4E7',100:'#FAE7CC',200:'#F4CF9E',300:'#ECB26B',400:'#E2923D',500:'#D17A1F',600:'#B25F16',700:'#8F4B14',800:'#743D15',900:'#5F3314',950:'#351A08'},
        indigo: {50:'#F2EEF8',100:'#E4DCF2',200:'#C9BCE6',300:'#A893D4',400:'#846DBE',500:'#6650A3',600:'#513E87',700:'#42326D',800:'#372B58',900:'#2E2647',950:'#1B1630'},
        violet: {50:'#F6EEF6',100:'#EDDCEC',200:'#DCB9DA',300:'#C48FC0',400:'#A663A1',500:'#8A4A85',600:'#703A6C',700:'#5B3058',800:'#4A2848',900:'#3E243D',950:'#251226'},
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
        xl: 'calc(var(--radius) + 4px)',
        '2xl': 'calc(var(--radius) + 8px)',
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

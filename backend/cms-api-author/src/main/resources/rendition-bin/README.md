# 번들 cwebp (libwebp 1.6.0)

**WebP 인코딩 엔진 (요약)**

| 우선 | 설명 |
|------|------|
| `cms.assets.rendition.engine: java` | 기본. **webp4j**(JNI, `dev.matrixlab.webp4j:webp4j-core`)로 인코딩. 실패 시 아래 프로세스 엔진으로 폴백. |
| `cms.assets.rendition.engine: cwebp` | **cwebp** / **ffmpeg** 외부 프로세스. 실패 시 webp4j로 폴백. |

`com.twelvemonkeys.imageio:imageio-webp`는 **읽기(ImageIO 디코드)**용이며, WebP **쓰기**는 webp4j 또는 이 바이너리 경로에 의존한다.

**cwebp 프로세스 경로 우선순위:** `cms.assets.rendition.cwebp.binary-path` → OS별 `binary-path-windows` / `binary-path-linux` / `binary-path-macos` → 아래 classpath 번들(`libwebp-1.6.0-*`) → PATH의 `cwebp`.

레거시 키 `cms.assets.rendition.webp.*`는 호환용으로 남아 있으며, 신규 설정은 `cms.assets.rendition.engine` 및 `cms.assets.rendition.cwebp.*` 를 사용한다.

**환경 변수 (예):** `CMS_ASSETS_RENDITION_ENGINE`, `CMS_ASSETS_RENDITION_INTERNAL_BINARY_PATH`, `CMS_ASSETS_RENDITION_INTERNAL_BINARY_PATH_WINDOWS` 등.

`binary-path` 와 현재 OS에 맞는 `binary-path-*` 가 모두 비어 있으면, JVM의 **OS·아키**에 맞는 패키지에서 `bin/cwebp`(또는 Windows `bin/cwebp.exe`)를 classpath로 읽어 임시 디렉터리에 복사해 실행합니다.

| 조건 | 디렉터리 (버전은 코드 `BundledCwebpSupport.LIBWEBP_BUNDLE_VERSION` 과 동일) |
|------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| Windows x64 | `libwebp-1.6.0-windows-x64/bin/cwebp.exe` |
| Linux aarch64 | `libwebp-1.6.0-linux-aarch64/bin/cwebp` |
| Linux x86_64 | `libwebp-1.6.0-linux-x86-64/bin/cwebp` |
| macOS arm64 (Apple Silicon) | `libwebp-1.6.0-mac-arm64/bin/cwebp` |
| macOS x86_64 (Intel) | `libwebp-1.6.0-mac-x86-64/bin/cwebp` |

- 각 패키지 루트의 **저작권·라이선스 파일**(`COPYING`, `PATENTS` 등)은 삭제하지 않습니다(배포물에 포함된 경우).
- `bin/`에는 렌디션에 필요한 **`cwebp` / `cwebp.exe`만** 두는 것을 권장합니다. Windows에서 동적 링크 DLL이 필요하면 `BundledCwebpSupport`의 companion 복사 목록에 맞춰 `bin`에 추가합니다.
- **라이선스**: libwebp는 BSD 스타일 라이선스입니다. 제품 NOTICE에 포함하는 것을 권장합니다.
- 번들이 없거나 미지원 아키면 **PATH** 또는 `binary-path-*` 로 폴백합니다.

**운영 설정 이관 (요약)**

| 이전 | 이후 |
|------|------|
| `cms.assets.rendition.webp.engine: libwebp` | `cms.assets.rendition.engine: cwebp` (또는 비우고 레거시 `webp.engine` 유지) |
| `cms.assets.rendition.webp.quality` | `cms.assets.rendition.cwebp.quality` |
| `cms.assets.rendition.webp.binary-path*` | `cms.assets.rendition.cwebp.binary-path*` |

추출 위치: `cms.assets.rendition.temp-dir`(또는 시스템 임시 디렉터리) 아래 `sunset-bundled-cwebp/` 입니다.

> 참고: 과거 커밋에 있던 libwebp SDK 잔재(include/lib/doc, 플랫폼별 약 6.5MB)는
> 실행 파일 `bin/cwebp`가 없어 런타임에서 쓰이지 않으므로 제거했다(2026-12-28).
> 번들을 다시 넣으려면 위 표의 경로에 `bin/cwebp`(Windows는 `bin/cwebp.exe`와 필요 DLL)만
> 추가하면 된다. 번들이 없으면 webp4j/PATH cwebp로 폴백한다.

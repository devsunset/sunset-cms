package com.sunset.cms.infra.security;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/**
 * PepperedPasswordEncoder 단위 테스트. 실제 pepper/비밀번호 값은 코드에 두지 않고
 * 실행 시점의 임의 값으로 검증한다.
 */
class PepperedPasswordEncoderTest {

    @Test
    void matchesOnlyWithSamePepperAndPassword() {
        String pepper = UUID.randomUUID().toString().substring(0, 16);
        String raw = UUID.randomUUID().toString().substring(0, 16);
        PepperedPasswordEncoder encoder =
                new PepperedPasswordEncoder(pepper, new BCryptPasswordEncoder());
        String hash = encoder.encode(raw);

        assertTrue(encoder.matches(raw, hash));
        assertFalse(encoder.matches(raw + "x", hash));

        PepperedPasswordEncoder otherPepper =
                new PepperedPasswordEncoder(UUID.randomUUID().toString().substring(0, 16), new BCryptPasswordEncoder());
        assertFalse(otherPepper.matches(raw, hash));
    }

    @Test
    void longPepperAndLongPasswordExceedingBcryptLimit() {
        // full-setup 실제 조합: 페퍼 64자(hex 32바이트) + 관리자 비밀번호 20자 = 84바이트.
        // 구 방식(이어 붙이기)은 BCrypt 72바이트 한계로 예외가 났다.
        String pepper = "0123456789abcdef".repeat(4);
        String raw = "Admin-Password-20ch!";
        PepperedPasswordEncoder encoder =
                new PepperedPasswordEncoder(pepper, new BCryptPasswordEncoder());
        String hash = encoder.encode(raw);

        assertTrue(encoder.matches(raw, hash));
        assertFalse(encoder.matches(raw + "x", hash));

        // 사용자가 입력하는 훨씬 긴 비밀번호(멀티바이트 포함)도 동작해야 한다.
        String longRaw = "긴비밀번호".repeat(30) + "!" + "a".repeat(100);
        String longHash = encoder.encode(longRaw);
        assertTrue(encoder.matches(longRaw, longHash));
        assertFalse(encoder.matches(longRaw + "b", longHash));
    }

    @Test
    void legacyHashFromPepperPlusPasswordStillMatches() {
        // 구 방식 해시: BCrypt(페퍼 + 비밀번호). 새 인코더가 폴백으로 대조해야 한다.
        String pepper = UUID.randomUUID().toString().substring(0, 16);
        String raw = UUID.randomUUID().toString().substring(0, 16);
        String legacyHash = new BCryptPasswordEncoder().encode(pepper + raw);

        PepperedPasswordEncoder encoder =
                new PepperedPasswordEncoder(pepper, new BCryptPasswordEncoder());
        assertTrue(encoder.matches(raw, legacyHash));
        assertFalse(encoder.matches(raw + "x", legacyHash));
    }

    @Test
    void legacyHashTruncatedAt72BytesStillMatches() {
        // 구버전 BCrypt는 72바이트 초과 입력의 앞 72바이트만 사용했다.
        String pepper = "0123456789abcdef".repeat(4);
        String raw = "Admin-Password-20ch!";
        String legacyHash = new BCryptPasswordEncoder().encode((pepper + raw).substring(0, 72));

        PepperedPasswordEncoder encoder =
                new PepperedPasswordEncoder(pepper, new BCryptPasswordEncoder());
        assertTrue(encoder.matches(raw, legacyHash));
        assertFalse(encoder.matches("Admin-Password-20ch?", legacyHash));
    }

    @Test
    void emptyPepperLongPassword() {
        PepperedPasswordEncoder encoder =
                new PepperedPasswordEncoder("", new BCryptPasswordEncoder());
        String raw = "a".repeat(200);
        String hash = encoder.encode(raw);
        assertTrue(encoder.matches(raw, hash));
        assertFalse(encoder.matches(raw + "b", hash));
    }
}

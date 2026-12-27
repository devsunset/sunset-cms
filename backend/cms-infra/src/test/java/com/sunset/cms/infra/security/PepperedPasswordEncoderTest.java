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
}

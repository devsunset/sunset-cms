package com.sunset.cms.author.auth;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

class TestAccountInitializerTest {

    private final JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
    private final PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);

    @Test
    void disabledCreatesNothing() {
        new TestAccountInitializer(jdbcTemplate, passwordEncoder, false, "long-enough-password").run(null);
        verify(jdbcTemplate, never()).update(anyString(), eq("test-editor"), anyString(), anyString(), anyString());
    }

    @Test
    void shortPasswordCreatesNothing() {
        new TestAccountInitializer(jdbcTemplate, passwordEncoder, true, "short").run(null);
        verify(passwordEncoder, never()).encode(anyString());
    }

    @Test
    void enabledCreatesFiveRoleAccounts() {
        when(passwordEncoder.encode("long-enough-password")).thenReturn("encoded");
        when(jdbcTemplate.update(anyString(), anyString(), anyString(), anyString(), anyString())).thenReturn(1);
        new TestAccountInitializer(jdbcTemplate, passwordEncoder, true, "long-enough-password").run(null);
        verify(jdbcTemplate, times(5)).update(anyString(), anyString(), eq("encoded"), anyString(), anyString());
        verify(jdbcTemplate).update(anyString(), eq("test-super-admin"), eq("encoded"), eq("SUPER_ADMIN"), eq("test-super-admin"));
        verify(jdbcTemplate).update(anyString(), eq("test-viewer"), eq("encoded"), eq("VIEWER"), eq("test-viewer"));
    }
}

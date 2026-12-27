package com.sunset.cms.infra.security;

import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;

/**
 * XssBodyRequestWrapper 클래스.
 *
 * 인증·인가 및 요청 보호 정책을 적용하는 보안 구성 요소이다.
 * 입력 필터링, 권한 검증, 보안 컨텍스트 처리 같은 교차 관심사를 담당한다.
 */
public final class XssBodyRequestWrapper extends HttpServletRequestWrapper {

    private final byte[] bodyBytes;
    private final String charset;

    public XssBodyRequestWrapper(HttpServletRequest request, byte[] bodyBytes) {
        super(request);
        this.bodyBytes = bodyBytes != null ? bodyBytes : new byte[0];
        String ct = request.getContentType();
        this.charset = parseCharset(ct);
    }

    private static String parseCharset(String contentType) {
        if (contentType == null) {
            return StandardCharsets.UTF_8.name();
        }
        String[] parts = contentType.split(";");
        for (int i = 1; i < parts.length; i++) {
            String part = parts[i].trim();
            if (part.toLowerCase().startsWith("charset=")) {
                return part.substring(8).trim();
            }
        }
        return StandardCharsets.UTF_8.name();
    }

    @Override
    public ServletInputStream getInputStream() {
        return new ServletInputStream() {
            private final ByteArrayInputStream delegate = new ByteArrayInputStream(bodyBytes);

            @Override
            public boolean isFinished() {
                return delegate.available() == 0;
            }

            @Override
            public boolean isReady() {
                return true;
            }

            @Override
            public void setReadListener(ReadListener readListener) {
                throw new UnsupportedOperationException("ReadListener not supported");
            }

            @Override
            public int read() {
                return delegate.read();
            }
        };
    }

    @Override
    public BufferedReader getReader() throws IOException {
        try {
            return new BufferedReader(new InputStreamReader(new ByteArrayInputStream(bodyBytes), charset));
        } catch (UnsupportedEncodingException e) {
            return new BufferedReader(new InputStreamReader(new ByteArrayInputStream(bodyBytes), StandardCharsets.UTF_8));
        }
    }
}

package com.sunset.cms.infra.security;

import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.security.cert.X509Certificate;

/**
 * 역방향 프록시·로드밸런서가 전달한 <b>클라이언트 인증서</b>에서 CN(Common Name)을 꺼냅니다.
 * <p>서블릿 표준 속성 {@code jakarta.servlet.request.X509Certificate}에 인증서 체인이 올라와 있어야 합니다.
 * mTLS를 쓰지 않는 환경에서는 속성이 비어 있고 {@code null}을 반환합니다.</p>
 */
@Component
@Slf4j
public class MtlsCertificateExtractor {

    private static final String X509_ATTRIBUTE = "jakarta.servlet.request.X509Certificate";

    public String extractClientCN(HttpServletRequest request) {
        X509Certificate[] certs = (X509Certificate[]) request.getAttribute(X509_ATTRIBUTE);
        if (certs != null && certs.length > 0) {
            String dn = certs[0].getSubjectX500Principal().getName();
            log.debug("Client certificate DN: {}", dn);
            return extractCN(dn);
        }
        return null;
    }

    private String extractCN(String dn) {
        for (String part : dn.split(",")) {
            String trimmed = part.trim();
            if (trimmed.toUpperCase().startsWith("CN=")) {
                return trimmed.substring(3);
            }
        }
        return null;
    }
}

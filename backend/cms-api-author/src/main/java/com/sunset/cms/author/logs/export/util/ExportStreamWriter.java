package com.sunset.cms.author.logs.export.util;

import java.io.IOException;
import java.io.OutputStream;

/**
 * ExportStreamWriter 인터페이스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
@FunctionalInterface
public interface ExportStreamWriter {

    void write(OutputStream out) throws IOException;
}

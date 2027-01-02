package com.sunset.cms.author.asset.asset.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.lang.reflect.Method;
import java.lang.reflect.Parameter;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.ibatis.annotations.Param;
import org.junit.jupiter.api.Test;

/**
 * AssetMapper.xml의 {@code #{params.xxx}}·OGNL 참조가 해당 메서드의 레코드 파라미터에
 * 실제로 존재하는지 검증한다.
 *
 * <p>동영상 처리 도입 때 width/height 갱신이 렌디션 전용 문(updateRenditionsAndReturn)이
 * 아니라 자산 부분 수정 문(updateAndReturn)에 들어가, width가 없는
 * AssetUpdateInternalRequest 바인딩이 실패해 자산 수정(PATCH)이 500이 된 사고의 재발 방지다.
 * MyBatis는 이런 불일치를 기동 시점에 잡지 못하고 요청 시점에만 터지므로 여기서 막는다.</p>
 */
class AssetMapperStatementParameterTest {

    private static final String MAPPER_XML =
            "/mapper/com/sunset/cms/author/asset/asset/mapper/AssetMapper.xml";

    private static final Pattern STATEMENT =
            Pattern.compile("<(select|insert|update|delete|sql)\\s+id=\"([^\"]+)\"[^>]*>(.*?)</\\1>",
                    Pattern.DOTALL);
    private static final Pattern INCLUDE =
            Pattern.compile("<include\\s+refid=\"([^\"]+)\"\\s*/>");

    @Test
    void everyRecordParameterReferenceExistsOnTheRecord() throws Exception {
        Map<String, String> statements = loadStatements();
        List<String> violations = new ArrayList<>();

        for (Method method : AssetMapper.class.getDeclaredMethods()) {
            String body = expandIncludes(statements.get(method.getName()), statements);
            if (body == null) {
                continue;
            }
            for (Parameter parameter : method.getParameters()) {
                Param param = parameter.getAnnotation(Param.class);
                if (param == null || !parameter.getType().isRecord()) {
                    continue;
                }
                Set<String> components = new HashSet<>();
                Arrays.stream(parameter.getType().getRecordComponents())
                        .forEach(component -> components.add(component.getName()));

                Pattern reference = Pattern.compile(
                        "(?<![\\w.])" + Pattern.quote(param.value()) + "\\.([A-Za-z_]\\w*)");
                Matcher matcher = reference.matcher(body);
                while (matcher.find()) {
                    String property = matcher.group(1);
                    if (!components.contains(property)) {
                        violations.add(method.getName() + ": " + param.value() + "." + property
                                + " 가 " + parameter.getType().getSimpleName() + "에 없음");
                    }
                }
            }
        }

        assertThat(violations).isEmpty();
    }

    @Test
    void renditionUpdatePersistsVideoDimensions() throws Exception {
        Map<String, String> statements = loadStatements();
        String rendition = statements.get("updateRenditionsAndReturn");
        assertThat(rendition)
                .contains("width = COALESCE(#{params.width}, width)")
                .contains("height = COALESCE(#{params.height}, height)");
        // 자산 부분 수정 문은 width/height를 건드리지 않는다(기존 크기 보존).
        assertThat(statements.get("updateAndReturn"))
                .doesNotContain("#{params.width}")
                .doesNotContain("#{params.height}");
    }

    private static Map<String, String> loadStatements() throws Exception {
        try (InputStream in = AssetMapperStatementParameterTest.class.getResourceAsStream(MAPPER_XML)) {
            assertThat(in).as("classpath에서 %s 를 찾을 수 있어야 한다", MAPPER_XML).isNotNull();
            String xml = new String(in.readAllBytes(), StandardCharsets.UTF_8);
            Map<String, String> statements = new HashMap<>();
            Matcher matcher = STATEMENT.matcher(xml);
            while (matcher.find()) {
                statements.put(matcher.group(2), matcher.group(3));
            }
            assertThat(statements).containsKeys("updateAndReturn", "updateRenditionsAndReturn");
            return statements;
        }
    }

    private static String expandIncludes(String body, Map<String, String> statements) {
        if (body == null) {
            return null;
        }
        String expanded = body;
        for (int depth = 0; depth < 5; depth++) {
            Matcher matcher = INCLUDE.matcher(expanded);
            if (!matcher.find()) {
                break;
            }
            StringBuffer next = new StringBuffer();
            matcher.reset();
            while (matcher.find()) {
                String fragment = statements.getOrDefault(matcher.group(1), "");
                matcher.appendReplacement(next, Matcher.quoteReplacement(fragment));
            }
            matcher.appendTail(next);
            expanded = next.toString();
        }
        return expanded;
    }
}

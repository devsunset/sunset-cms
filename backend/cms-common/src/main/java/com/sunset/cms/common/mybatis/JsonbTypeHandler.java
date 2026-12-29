package com.sunset.cms.common.mybatis;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.ibatis.type.BaseTypeHandler;
import org.apache.ibatis.type.JdbcType;
import org.apache.ibatis.type.MappedJdbcTypes;
import org.apache.ibatis.type.MappedTypes;
import org.postgresql.util.PGobject;

import java.sql.CallableStatement;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Map;

/**
 * PostgreSQL {@code JSONB} 컬럼 ↔ Java {@code Map<String, Object>} 매핑용 {@link org.apache.ibatis.type.TypeHandler}.
 * <p><b>등록 방식:</b> {@link com.sunset.cms.infra.config.MyBatisConfig}에서 타입 핸들러로 명시 등록하고,
 * 매퍼 XML에서는 {@code jdbcType=OTHER} 등과 함께 사용하는 패턴이 일반적입니다.</p>
 * <p><b>NULL/빈 JSON:</b> 컬럼이 NULL이면 빈 맵 등으로 매핑하는 로직은 {@link #parseJson}에 있습니다.</p>
 */
@MappedTypes(Map.class)
@MappedJdbcTypes(JdbcType.OTHER)
/**
 * JsonbTypeHandler 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class JsonbTypeHandler extends BaseTypeHandler<Map<String, Object>> {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    @Override
    public void setNonNullParameter(PreparedStatement ps, int i, Map<String, Object> parameter,
                                    JdbcType jdbcType) throws SQLException {
        PGobject pgObject = new PGobject();
        pgObject.setType("jsonb");
        try {
            pgObject.setValue(OBJECT_MAPPER.writeValueAsString(parameter));
        } catch (JsonProcessingException e) {
            throw new SQLException("Error converting Map to JSONB", e);
        }
        ps.setObject(i, pgObject);
    }

    @Override
    public Map<String, Object> getNullableResult(ResultSet rs, String columnName) throws SQLException {
        return parseJson(rs.getString(columnName));
    }

    @Override
    public Map<String, Object> getNullableResult(ResultSet rs, int columnIndex) throws SQLException {
        return parseJson(rs.getString(columnIndex));
    }

    @Override
    public Map<String, Object> getNullableResult(CallableStatement cs, int columnIndex) throws SQLException {
        return parseJson(cs.getString(columnIndex));
    }

    private Map<String, Object> parseJson(String json) throws SQLException {
        if (json == null) {
            return Map.of();
        }
        try {
            return OBJECT_MAPPER.readValue(json, MAP_TYPE);
        } catch (JsonProcessingException e) {
            throw new SQLException("Error parsing JSONB", e);
        }
    }
}

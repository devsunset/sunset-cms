package com.sunset.cms.infra.mybatis;

import org.apache.ibatis.type.BaseTypeHandler;
import org.apache.ibatis.type.JdbcType;
import org.apache.ibatis.type.MappedJdbcTypes;
import org.apache.ibatis.type.MappedTypes;

import java.sql.Array;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * PostgreSQL {@code text[]} 컬럼과 Java {@code List<String>} 간 매핑.
 * <p><b>왜 String[] 핸들러와 별도인가:</b> Record/DTO에서 태그 목록 등을 {@code List}로 두는 경우가 많아
 * 동일한 DB 타입에 대해 리스트 친화 API를 제공합니다. 저장 시 {@code List} → 배열 → {@link java.sql.Array} 순으로 변환합니다.</p>
 */
@MappedTypes(List.class)
@MappedJdbcTypes(JdbcType.ARRAY)
/**
 * TextStringListTypeHandler 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class TextStringListTypeHandler extends BaseTypeHandler<List<String>> {

    @Override
    public void setNonNullParameter(PreparedStatement ps, int i, List<String> parameter, JdbcType jdbcType)
            throws SQLException {
        String[] arr = parameter.toArray(new String[0]);
        Array array = ps.getConnection().createArrayOf("text", arr);
        ps.setArray(i, array);
    }

    @Override
    public List<String> getNullableResult(ResultSet rs, String columnName) throws SQLException {
        return toList(rs.getArray(columnName));
    }

    @Override
    public List<String> getNullableResult(ResultSet rs, int columnIndex) throws SQLException {
        return toList(rs.getArray(columnIndex));
    }

    @Override
    public List<String> getNullableResult(java.sql.CallableStatement cs, int columnIndex) throws SQLException {
        return toList(cs.getArray(columnIndex));
    }

    private static List<String> toList(Array array) throws SQLException {
        if (array == null) {
            return null;
        }
        Object obj = array.getArray();
        if (obj == null) {
            return null;
        }
        if (obj instanceof String[] s) {
            return s.length == 0 ? List.of() : new ArrayList<>(Arrays.asList(s));
        }
        if (obj instanceof Object[] o) {
            if (o.length == 0) {
                return List.of();
            }
            List<String> out = new ArrayList<>(o.length);
            for (Object v : o) {
                out.add(v == null ? null : String.valueOf(v));
            }
            return out;
        }
        return null;
    }
}

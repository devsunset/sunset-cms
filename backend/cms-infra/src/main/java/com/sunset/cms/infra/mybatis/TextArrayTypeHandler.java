package com.sunset.cms.infra.mybatis;

import org.apache.ibatis.type.BaseTypeHandler;
import org.apache.ibatis.type.JdbcType;
import org.apache.ibatis.type.MappedJdbcTypes;
import org.apache.ibatis.type.MappedTypes;

import java.sql.Array;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

/**
 * PostgreSQL {@code text[]} 배열 컬럼과 Java {@code String[]} 간 변환을 담당합니다.
 * <p>JDBC {@link java.sql.Array}를 사용하므로 드라이버가 PostgreSQL 배열 타입을 이해해야 합니다.</p>
 */
@MappedTypes(String[].class)
@MappedJdbcTypes(JdbcType.ARRAY)
/**
 * TextArrayTypeHandler 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class TextArrayTypeHandler extends BaseTypeHandler<String[]> {

    @Override
    public void setNonNullParameter(PreparedStatement ps, int i, String[] parameter, JdbcType jdbcType)
            throws SQLException {
        Array array = ps.getConnection().createArrayOf("text", parameter);
        ps.setArray(i, array);
    }

    @Override
    public String[] getNullableResult(ResultSet rs, String columnName) throws SQLException {
        Array array = rs.getArray(columnName);
        return toStringArray(array);
    }

    @Override
    public String[] getNullableResult(ResultSet rs, int columnIndex) throws SQLException {
        Array array = rs.getArray(columnIndex);
        return toStringArray(array);
    }

    @Override
    public String[] getNullableResult(java.sql.CallableStatement cs, int columnIndex) throws SQLException {
        Array array = cs.getArray(columnIndex);
        return toStringArray(array);
    }

    private static String[] toStringArray(Array array) throws SQLException {
        if (array == null) {
            return null;
        }
        Object obj = array.getArray();
        if (obj == null) {
            return null;
        }
        if (obj instanceof String[] s) {
            return s;
        }
        if (obj instanceof Object[] o) {
            String[] out = new String[o.length];
            for (int i = 0; i < o.length; i++) {
                Object v = o[i];
                out[i] = v == null ? null : String.valueOf(v);
            }
            return out;
        }
        return null;
    }
}


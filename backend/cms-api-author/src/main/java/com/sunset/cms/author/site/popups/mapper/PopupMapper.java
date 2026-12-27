package com.sunset.cms.author.site.popups.mapper;

import com.sunset.cms.author.site.popups.dto.request.PopupUpsertRequest;
import com.sunset.cms.author.site.popups.dto.request.PopupSearchFilter;
import com.sunset.cms.author.site.popups.dto.row.PopupRow;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * PopupMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface PopupMapper {
    List<PopupRow> selectPopups(@Param("filter") PopupSearchFilter filter);

    PopupRow findPopup(@Param("id") long id);

    int insertPopup(@Param("body") PopupUpsertRequest body, @Param("userId") String userId);

    int updatePopup(@Param("id") long id, @Param("body") PopupUpsertRequest body, @Param("userId") String userId);

    int deletePopup(@Param("id") long id);
}

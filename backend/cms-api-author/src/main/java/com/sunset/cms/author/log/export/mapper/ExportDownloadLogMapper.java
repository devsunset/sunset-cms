package com.sunset.cms.author.log.export.mapper;

import com.sunset.cms.author.log.export.dto.response.ExportDownloadLogItemInternalResponse;

import com.sunset.cms.author.log.export.dto.request.ExportDownloadLogInsertInternalRequest;
import com.sunset.cms.author.log.export.dto.response.ExportDownloadLogItemResponse;
import com.sunset.cms.author.log.export.dto.request.ExportDownloadLogInternalRequest;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
/**
 * ExportDownloadLogMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ExportDownloadLogMapper {

    void insert(ExportDownloadLogInsertInternalRequest row);

    List<ExportDownloadLogItemInternalResponse> selectList(ExportDownloadLogInternalRequest query);

    long countByFilter(ExportDownloadLogInternalRequest query);
}

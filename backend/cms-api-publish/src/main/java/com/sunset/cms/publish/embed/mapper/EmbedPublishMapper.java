package com.sunset.cms.publish.embed.mapper;

import com.sunset.cms.publish.embed.dto.request.EmbedViewRecordRequest;
import com.sunset.cms.publish.embed.dto.response.EmbedDefinitionInternalResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** 임베드 제공 데이터 접근 계약. */
@Mapper
public interface EmbedPublishMapper {

    EmbedDefinitionInternalResponse selectEmbedByKey(@Param("embedKey") String embedKey);

    int updateEmbedView(EmbedViewRecordRequest params);
}

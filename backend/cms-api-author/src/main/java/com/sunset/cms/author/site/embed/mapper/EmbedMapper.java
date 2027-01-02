package com.sunset.cms.author.site.embed.mapper;

import com.sunset.cms.author.site.embed.dto.request.EmbedWriteInternalRequest;
import com.sunset.cms.author.site.embed.dto.response.EmbedInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** 외부 임베드 데이터 접근 계약. */
@Mapper
public interface EmbedMapper {

    List<EmbedInternalResponse> selectEmbeds();

    EmbedInternalResponse selectEmbedById(@Param("id") long id);

    Long countPublishedContentBySlug(@Param("slug") String slug);

    Long insertEmbed(EmbedWriteInternalRequest params);

    int updateEmbed(EmbedWriteInternalRequest params);

    int deleteEmbed(@Param("id") long id);
}

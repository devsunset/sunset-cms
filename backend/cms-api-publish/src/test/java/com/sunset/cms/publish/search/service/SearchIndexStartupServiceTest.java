package com.sunset.cms.publish.search.service;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.infra.elasticsearch.ElasticsearchIndexService;
import com.sunset.cms.publish.content.mapper.PublishMapper;
import org.junit.jupiter.api.Test;

/** 기동 시 누락 색인 자동 복구 테스트. */
class SearchIndexStartupServiceTest {

    private final PublishMapper publishMapper = mock(PublishMapper.class);
    private final ElasticsearchIndexService elasticsearchIndexService =
            mock(ElasticsearchIndexService.class);
    private final PublishSearchReindexService reindexService =
            mock(PublishSearchReindexService.class);
    private final SearchIndexStartupService initializer =
            new SearchIndexStartupService(
                    publishMapper, elasticsearchIndexService, reindexService);

    @Test
    void indexesWhenIndexIsEmptyButPublishedContentExists() {
        when(publishMapper.countAllPublished()).thenReturn(11L);
        when(elasticsearchIndexService.countPublishedDocuments()).thenReturn(0L);

        initializer.indexMissingPublishedContent();

        verify(reindexService).reindexAllPublished(false, "startup");
    }

    @Test
    void skipsWhenIndexAlreadyCoversPublishedContent() {
        when(publishMapper.countAllPublished()).thenReturn(11L);
        when(elasticsearchIndexService.countPublishedDocuments()).thenReturn(11L);

        initializer.indexMissingPublishedContent();

        verify(reindexService, never()).reindexAllPublished(false, "startup");
    }

    @Test
    void reindexesWhenStaleDocumentsMaskMissingContent() {
        when(publishMapper.countAllPublished()).thenReturn(11L);
        when(elasticsearchIndexService.countPublishedDocuments()).thenReturn(12L);

        initializer.indexMissingPublishedContent();

        verify(reindexService).reindexAllPublished(false, "startup");
    }

    @Test
    void reindexesWhenLegacyJsonBodyDocumentsRemain() {
        when(publishMapper.countAllPublished()).thenReturn(11L);
        when(elasticsearchIndexService.countPublishedDocuments()).thenReturn(11L);
        when(elasticsearchIndexService.countLegacyBodyDocuments()).thenReturn(11L);

        initializer.indexMissingPublishedContent();

        verify(reindexService).reindexAllPublished(false, "startup");
    }

    @Test
    void skipsWhenNothingPublished() {
        when(publishMapper.countAllPublished()).thenReturn(0L);

        initializer.indexMissingPublishedContent();

        verify(reindexService, never()).reindexAllPublished(false, "startup");
    }
}

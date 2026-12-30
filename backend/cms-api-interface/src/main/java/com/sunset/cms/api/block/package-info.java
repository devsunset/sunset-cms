/**
 * 외부 연동 API 계약 모듈. 계약 DTO는 com.sunset.cms.api.external 아래에
 * 두고, 구현은 publish 앱의 external 단위가 담당한다. 인증은 X-API-Key
 * 헤더({@code CMS_EXTERNAL_API_KEY})가 필수이며 키 미설정·불일치는 401이다.
 */
package com.sunset.cms.api.block;

package com.sunset.cms.author.system.license.mapper;

import org.apache.ibatis.annotations.Mapper;

/** 라이선스 사용량 실측 매퍼. */
@Mapper
public interface LicenseMapper {

    long countUsers();

    long countContents();
}

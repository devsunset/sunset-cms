package com.sunset.cms.author.system.code.service;

import com.sunset.cms.author.system.code.dto.response.CommonCodeGroupInternalResponse;
import com.sunset.cms.author.system.code.dto.response.CommonCodeItemInternalResponse;
import com.sunset.cms.author.system.code.mapper.CommonCodeMapper;
import com.sunset.cms.author.system.rbac.security.PermBean;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 공통코드 삭제 전용 서비스.
 *
 * <p>시스템 전용 그룹·코드, 코드가 남은 그룹, 하위 코드가 있는 코드,
 * 사용자·자산 등에서 참조 중인 코드는 삭제하지 않는다(미사용 전환 안내).
 */
@Service
@RequiredArgsConstructor
public class CommonCodeDeleteService {

    private final CommonCodeMapper mapper;
    private final PermBean perm;

    @Transactional
    public void deleteGroup(long id) {
        CommonCodeGroupInternalResponse existing = mapper.selectGroupById(id, perm.isSuperAdmin());
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (Boolean.TRUE.equals(existing.systemOnly())) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "시스템 전용 그룹은 삭제할 수 없습니다. 사용 여부를 미사용으로 바꿔 주세요.");
        }
        if (mapper.countItemsByGroupId(id) > 0) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "코드가 남아 있는 그룹은 삭제할 수 없습니다. 코드를 먼저 삭제해 주세요.");
        }
        if (mapper.deleteGroup(id) == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
    }

    @Transactional
    public void deleteItem(long id) {
        CommonCodeItemInternalResponse existing = mapper.selectItemById(id, perm.isSuperAdmin());
        if (existing == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (Boolean.TRUE.equals(existing.systemOnly())) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "시스템 전용 코드는 삭제할 수 없습니다. 사용 여부를 미사용으로 바꿔 주세요.");
        }
        if (mapper.countChildItems(id) > 0) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "하위 코드가 있는 코드는 삭제할 수 없습니다. 하위 코드를 먼저 삭제해 주세요.");
        }
        if (mapper.countItemReferences(id) > 0) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT, "사용자·자산 등에서 사용 중인 코드는 삭제할 수 없습니다. 사용 여부를 미사용으로 바꿔 주세요.");
        }
        if (mapper.deleteItem(id) == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
    }
}

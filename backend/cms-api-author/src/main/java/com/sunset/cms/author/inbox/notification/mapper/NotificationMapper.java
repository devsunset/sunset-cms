package com.sunset.cms.author.inbox.notification.mapper;

import com.sunset.cms.author.inbox.notification.dto.response.NotificationInternalResponse;
import com.sunset.cms.author.system.template.dto.response.NotificationTemplateInternalResponse;
import com.sunset.cms.author.inbox.notification.dto.request.NotificationInternalRequest;
import com.sunset.cms.author.inbox.notification.dto.response.NotificationInboxInternalResponse;
import com.sunset.cms.author.inbox.notification.dto.response.NotificationRecipientStatusInternalResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
/**
 * NotificationMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface NotificationMapper {

    NotificationTemplateInternalResponse selectTemplateByCode(@Param("templateCode") String templateCode);

    List<NotificationTemplateInternalResponse> selectTemplates();

    void upsertTemplate(NotificationTemplateInternalResponse t);

    int softDeleteTemplateByCode(
            @Param("templateCode") String templateCode,
            @Param("deletedBy") String deletedBy,
            @Param("updatedBy") String updatedBy);

    Long insertNotificationAndReturnId(NotificationInternalResponse n);

    void insertRecipients(
            @Param("notificationId") long notificationId,
            @Param("receiverUserIds") List<String> receiverUserIds);

    /** 커밋 후 메일 등 외부 연동용 스냅샷 조회 */
    NotificationInternalResponse selectNotificationById(@Param("id") long id);

    List<NotificationInboxInternalResponse> selectInboxList(NotificationInternalRequest query);

    long countInbox(NotificationInternalRequest query);

    List<NotificationInboxInternalResponse> selectSentBoxList(NotificationInternalRequest query);

    long countSentBox(NotificationInternalRequest query);

    NotificationInboxInternalResponse selectInboxById(
            @Param("notificationId") long notificationId,
            @Param("receiverUserId") String receiverUserId);

    int markRead(
            @Param("notificationId") long notificationId,
            @Param("receiverUserId") String receiverUserId);

    int markAllRead(NotificationInternalRequest query);

    long countUnread(@Param("receiverUserId") String receiverUserId);

    List<NotificationInternalResponse> selectSentList(NotificationInternalRequest query);

    long countSent(NotificationInternalRequest query);

    List<NotificationRecipientStatusInternalResponse> selectRecipientsStatusForSender(
            @Param("notificationId") long notificationId,
            @Param("senderUserId") String senderUserId);

    void insertDeliveryLog(
            @Param("notificationId") long notificationId,
            @Param("channel") String channel,
            @Param("status") String status,
            @Param("errorMessage") String errorMessage);
}


package com.sunset.cms.author.notification.mapper;

import com.sunset.cms.author.notification.dto.entity.NotificationEntity;
import com.sunset.cms.author.system.templates.dto.entity.NotificationTemplateEntity;
import com.sunset.cms.author.notification.dto.params.NotificationParams;
import com.sunset.cms.author.notification.dto.row.NotificationInboxRow;
import com.sunset.cms.author.notification.dto.row.NotificationRecipientStatusRow;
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

    NotificationTemplateEntity findTemplateByCode(@Param("templateCode") String templateCode);

    List<NotificationTemplateEntity> selectTemplates();

    void upsertTemplate(NotificationTemplateEntity t);

    int softDeleteTemplateByCode(
            @Param("templateCode") String templateCode,
            @Param("deletedBy") String deletedBy,
            @Param("updatedBy") String updatedBy);

    void insertNotification(NotificationEntity n);

    void insertRecipients(
            @Param("notificationId") long notificationId,
            @Param("receiverUserIds") List<String> receiverUserIds);

    /** 커밋 후 메일 등 외부 연동용 스냅샷 조회 */
    NotificationEntity findNotificationById(@Param("id") long id);

    List<NotificationInboxRow> selectInboxList(NotificationParams query);

    long countInbox(NotificationParams query);

    List<NotificationInboxRow> selectSentBoxList(NotificationParams query);

    long countSentBox(NotificationParams query);

    NotificationInboxRow findInboxById(
            @Param("notificationId") long notificationId,
            @Param("receiverUserId") String receiverUserId);

    int markRead(
            @Param("notificationId") long notificationId,
            @Param("receiverUserId") String receiverUserId);

    int markAllRead(NotificationParams query);

    long countUnread(@Param("receiverUserId") String receiverUserId);

    List<NotificationEntity> selectSentList(NotificationParams query);

    long countSent(NotificationParams query);

    List<NotificationRecipientStatusRow> selectRecipientsStatusForSender(
            @Param("notificationId") long notificationId,
            @Param("senderUserId") String senderUserId);

    void insertDeliveryLog(
            @Param("notificationId") long notificationId,
            @Param("channel") String channel,
            @Param("status") String status,
            @Param("errorMessage") String errorMessage);
}


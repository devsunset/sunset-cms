package com.sunset.cms.author.notification.dto.response;

import java.time.OffsetDateTime;

/** NotificationRecipientStatusInternalResponse 레코드. */
public record NotificationRecipientStatusInternalResponse(
        String receiverUserId,
        OffsetDateTime readAt) {
}

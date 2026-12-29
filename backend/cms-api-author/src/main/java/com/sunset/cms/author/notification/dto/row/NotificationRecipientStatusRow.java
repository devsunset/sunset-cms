package com.sunset.cms.author.notification.dto.row;

import java.time.OffsetDateTime;

/** NotificationRecipientStatusRow 레코드. */
public record NotificationRecipientStatusRow(
        String receiverUserId,
        OffsetDateTime readAt) {
}

package com.sunset.cms.common.mail.adapter;

import com.sunset.cms.common.mail.dto.request.OutboundEmailRequest;
import com.sunset.cms.common.mail.port.OutboundEmailPort;
import lombok.extern.slf4j.Slf4j;

@Slf4j
public class LoggingOutboundEmailAdapter implements OutboundEmailPort {

    @Override
    public void send(OutboundEmailRequest message) {
        if (message == null) {
            return;
        }
        log.info(
                "[mail stub] would send email to={} subject={} (body omitted)",
                message.to(),
                message.subject());
    }
}

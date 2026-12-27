package com.ltm.cbcms.corporatedirectoryservice.client;

import feign.RequestInterceptor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;

public class IdentityFeignConfig {

    @Bean
    public RequestInterceptor identityServiceTokenInterceptor(
            @Value("${cbcms.internal-service-token}")
            String internalServiceToken) {

        return template -> template.header(
                "X-Internal-Service-Token",
                internalServiceToken
        );
    }
}
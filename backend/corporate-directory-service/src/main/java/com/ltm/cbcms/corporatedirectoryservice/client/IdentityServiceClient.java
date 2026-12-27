package com.ltm.cbcms.corporatedirectoryservice.client;

import com.ltm.cbcms.corporatedirectoryservice.dto.CorporateAdminProvisioningRequest;
import com.ltm.cbcms.corporatedirectoryservice.dto.CorporateAdminProvisioningResponse;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(
        name = "identity-service",
        configuration = IdentityFeignConfig.class
)
public interface IdentityServiceClient {

    @PostMapping("/internal/v1/corporate-admins/provision")
    CorporateAdminProvisioningResponse provisionCorporateAdmin(
            @RequestBody CorporateAdminProvisioningRequest request
    );
}
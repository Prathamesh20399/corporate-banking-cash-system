package com.ltm.cbcms.corporatedirectoryservice.dto;

public record CorporateAdminProvisioningResponse(
        String userId,
        String email,
        String corporateId,
        String roleCode,
        String status
) {
}
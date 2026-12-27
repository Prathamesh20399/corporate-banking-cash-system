package com.ltm.cbcms.identityservice.dtos;

public record CorporateAdminProvisioningResponse(
        String userId,
        String email,
        String corporateId,
        String roleCode,
        String status
) {}
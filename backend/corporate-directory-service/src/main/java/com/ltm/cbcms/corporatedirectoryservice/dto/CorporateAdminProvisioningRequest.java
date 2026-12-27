package com.ltm.cbcms.corporatedirectoryservice.dto;

public record CorporateAdminProvisioningRequest(
        String corporateId,
        String email,
        String fullName
) {
}
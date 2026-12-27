package com.ltm.cbcms.identityservice.dtos;

public record CorporateAdminProvisioningRequest(
        String corporateId,
        String email,
        String fullName
) {}
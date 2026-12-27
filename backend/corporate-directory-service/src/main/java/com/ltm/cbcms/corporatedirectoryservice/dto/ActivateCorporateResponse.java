package com.ltm.cbcms.corporatedirectoryservice.dto;

public record ActivateCorporateResponse(
        String corporateId,
        String corporateStatus,
        String userId,
        String email,
        String initialPassword
) {
}
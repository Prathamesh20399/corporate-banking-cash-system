package com.ltm.cbcms.corporatedirectoryservice.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record ActivateCorporateRequest(

        @NotBlank(message = "Administrator email is required")
        @Email(message = "Administrator email must be valid")
        String adminEmail,

        @NotBlank(message = "Administrator full name is required")
        String adminFullName

) {
}
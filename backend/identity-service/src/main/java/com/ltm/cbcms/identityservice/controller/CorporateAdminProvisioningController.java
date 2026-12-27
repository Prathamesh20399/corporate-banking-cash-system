package com.ltm.cbcms.identityservice.controller;

import com.ltm.cbcms.identityservice.dtos.CorporateAdminProvisioningRequest;
import com.ltm.cbcms.identityservice.dtos.CorporateAdminProvisioningResponse;

import com.ltm.cbcms.identityservice.service.CorporateAdminProvisioningService;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/internal/v1/corporate-admins")
public class CorporateAdminProvisioningController {

    private final CorporateAdminProvisioningService
            provisioningService;

    @PostMapping("/provision")
    public CorporateAdminProvisioningResponse provision(
            @RequestBody CorporateAdminProvisioningRequest request) {

        return provisioningService
                .provisionCorporateAdmin(request);
    }
}
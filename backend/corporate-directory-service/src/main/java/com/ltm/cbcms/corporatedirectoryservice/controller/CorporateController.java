package com.ltm.cbcms.corporatedirectoryservice.controller;

import com.ltm.cbcms.corporatedirectoryservice.dto.ActivateCorporateRequest;
import com.ltm.cbcms.corporatedirectoryservice.dto.ActivateCorporateResponse;
import com.ltm.cbcms.corporatedirectoryservice.dto.CorporateResponse;

import com.ltm.cbcms.corporatedirectoryservice.service.CorporateService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/corporates")
@RequiredArgsConstructor
public class CorporateController {

    private final CorporateService corporateService;

    // --------------------------------------------------
    // GET ACTIVE CORPORATES
    // --------------------------------------------------

    @GetMapping
    public List<CorporateResponse> getActiveCorporates() {

        return corporateService.getActiveCorporates();
    }

    // --------------------------------------------------
    // GET PENDING ACTIVATION CORPORATES
    // --------------------------------------------------

    @GetMapping("/pending-activation")
    public List<CorporateResponse> getPendingActivationCorporates() {

        return corporateService.getPendingActivationCorporates();
    }

    // --------------------------------------------------
    // GET CORPORATE BY ID
    // --------------------------------------------------

    @GetMapping("/{id}")
    public CorporateResponse getCorporateById(
            @PathVariable String id) {

        return corporateService.getCorporateById(id);
    }

    // --------------------------------------------------
    // ACTIVATE CORPORATE
    // --------------------------------------------------

    @PostMapping("/{id}/activate")
    @PreAuthorize("hasAuthority('ROLE_BANK_CORPORATE_ADMIN')")
    public ActivateCorporateResponse activateCorporate(
            @PathVariable String id,
            @Valid @RequestBody ActivateCorporateRequest request) {

        return corporateService.activateCorporate(id, request);
    }
}
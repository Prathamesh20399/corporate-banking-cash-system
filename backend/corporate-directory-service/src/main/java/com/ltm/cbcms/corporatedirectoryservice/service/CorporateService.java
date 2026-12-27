package com.ltm.cbcms.corporatedirectoryservice.service;

import com.ltm.cbcms.corporatedirectoryservice.client.IdentityServiceClient;

import com.ltm.cbcms.corporatedirectoryservice.dto.ActivateCorporateRequest;
import com.ltm.cbcms.corporatedirectoryservice.dto.ActivateCorporateResponse;
import com.ltm.cbcms.corporatedirectoryservice.dto.CorporateAdminProvisioningRequest;
import com.ltm.cbcms.corporatedirectoryservice.dto.CorporateAdminProvisioningResponse;
import com.ltm.cbcms.corporatedirectoryservice.dto.CorporateProvisioningRequest;
import com.ltm.cbcms.corporatedirectoryservice.dto.CorporateResponse;

import com.ltm.cbcms.corporatedirectoryservice.entity.Corporate;
import com.ltm.cbcms.corporatedirectoryservice.repository.CorporateRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CorporateService {

    private static final String ACTIVE = "ACTIVE";

    private static final String PENDING_ACTIVATION =
            "PENDING_ACTIVATION";

    private final CorporateRepository corporateRepository;

    private final IdentityServiceClient identityServiceClient;

    @Value("${cbcms.dev.initial-corporate-password}")
    private String initialPassword;

    // --------------------------------------------------
    // GET ACTIVE CORPORATES
    // --------------------------------------------------

    @Transactional(readOnly = true)
    public List<CorporateResponse> getActiveCorporates() {

        return corporateRepository.findByStatus(ACTIVE)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // --------------------------------------------------
    // GET PENDING ACTIVATION CORPORATES
    // --------------------------------------------------

    @Transactional(readOnly = true)
    public List<CorporateResponse> getPendingActivationCorporates() {

        return corporateRepository.findByStatus(PENDING_ACTIVATION)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // --------------------------------------------------
    // GET CORPORATE BY ID
    // --------------------------------------------------

    @Transactional(readOnly = true)
    public CorporateResponse getCorporateById(String id) {

        Corporate corporate = corporateRepository.findById(id)
                .orElseThrow(() ->
                        new CorporateNotFoundException(
                                "Corporate not found"
                        )
                );

        return toResponse(corporate);
    }

    // --------------------------------------------------
    // CORPORATE PROVISIONING
    // --------------------------------------------------

    @Transactional
    public CorporateResponse provisionCorporate(
            CorporateProvisioningRequest request) {

        return corporateRepository.findById(request.corporateId())
                .map(existing -> {

                    if (!existing.getLegalName().equals(request.legalName())
                            || !existing.getRegistrationRef()
                            .equals(request.registrationRef())
                            || !existing.getCountryCode()
                            .equals(request.countryCode())) {

                        throw new ResponseStatusException(
                                HttpStatus.CONFLICT,
                                "Corporate already exists with different details"
                        );
                    }

                    return toResponse(existing);
                })
                .orElseGet(() -> {

                    Corporate corporate = new Corporate();

                    corporate.setId(request.corporateId());
                    corporate.setLegalName(request.legalName());
                    corporate.setRegistrationRef(request.registrationRef());
                    corporate.setCountryCode(request.countryCode());

                    corporate.setStatus(PENDING_ACTIVATION);

                    Corporate saved =
                            corporateRepository.saveAndFlush(corporate);

                    return toResponse(saved);
                });
    }

    // --------------------------------------------------
    // ACTIVATE CORPORATE AND PROVISION INITIAL ADMIN
    // --------------------------------------------------

    @Transactional
    public ActivateCorporateResponse activateCorporate(
            String corporateId,
            ActivateCorporateRequest request) {

        Corporate corporate = corporateRepository.findById(corporateId)
                .orElseThrow(() ->
                        new CorporateNotFoundException(
                                "Corporate not found"
                        )
                );

        // Only pending or already-active corporates
        // are eligible for this operation.

        if (!PENDING_ACTIVATION.equals(corporate.getStatus())
                && !ACTIVE.equals(corporate.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Corporate cannot be activated in status "
                            + corporate.getStatus()
            );
        }

        // --------------------------------------------------
        // STEP 1: PREPARE IDENTITY PROVISIONING REQUEST
        // --------------------------------------------------

        CorporateAdminProvisioningRequest provisioningRequest =
                new CorporateAdminProvisioningRequest(
                        corporateId,
                        request.adminEmail(),
                        request.adminFullName()
                );

        // --------------------------------------------------
        // STEP 2: CALL IDENTITY SERVICE THROUGH OPENFEIGN
        // --------------------------------------------------

        CorporateAdminProvisioningResponse admin =
                identityServiceClient.provisionCorporateAdmin(
                        provisioningRequest
                );

        // Validate the downstream response.

        if (admin == null
                || admin.userId() == null
                || admin.userId().isBlank()
                || !corporateId.equals(admin.corporateId())
                || !"CORPORATE_ADMIN".equals(admin.roleCode())
                || !ACTIVE.equals(admin.status())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Identity Service returned an invalid provisioning response"
            );
        }

        // --------------------------------------------------
        // STEP 3: ACTIVATE CORPORATE
        // --------------------------------------------------

        if (PENDING_ACTIVATION.equals(corporate.getStatus())) {

            corporate.setStatus(ACTIVE);

            corporateRepository.saveAndFlush(corporate);
        }

        // --------------------------------------------------
        // STEP 4: RETURN ACTIVATION DETAILS
        // --------------------------------------------------

        return new ActivateCorporateResponse(
                corporate.getId(),
                corporate.getStatus(),
                admin.userId(),
                admin.email(),
                initialPassword
        );
    }

    // --------------------------------------------------
    // RESPONSE MAPPING
    // --------------------------------------------------

    private CorporateResponse toResponse(Corporate corporate) {

        return new CorporateResponse(
                corporate.getId(),
                corporate.getLegalName(),
                corporate.getRegistrationRef(),
                corporate.getCountryCode(),
                corporate.getStatus()
        );
    }
}
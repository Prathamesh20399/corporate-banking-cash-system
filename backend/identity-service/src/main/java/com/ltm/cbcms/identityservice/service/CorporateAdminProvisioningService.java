package com.ltm.cbcms.identityservice.service;

import com.ltm.cbcms.identityservice.dtos.CorporateAdminProvisioningRequest;
import com.ltm.cbcms.identityservice.dtos.CorporateAdminProvisioningResponse;

import com.ltm.cbcms.identityservice.entity.AppUser;
import com.ltm.cbcms.identityservice.entity.CorporateUser;
import com.ltm.cbcms.identityservice.entity.UserRoleAssignment;

import com.ltm.cbcms.identityservice.repository.AppUserRepository;
import com.ltm.cbcms.identityservice.repository.CorporateUserRepository;
import com.ltm.cbcms.identityservice.repository.UserRoleAssignmentRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class CorporateAdminProvisioningService {

    private static final String CORPORATE_ADMIN =
            "CORPORATE_ADMIN";

    private static final String PAYMENT_MAKER =
            "PAYMENT_MAKER";

    private static final String ACTIVE = "ACTIVE";

    private static final String CORPORATE = "CORPORATE";

    private final AppUserRepository appUserRepository;

    private final CorporateUserRepository corporateUserRepository;

    private final UserRoleAssignmentRepository
            userRoleAssignmentRepository;

    private final PasswordEncoder passwordEncoder;

    @Value("${cbcms.dev.initial-corporate-password}")
    private String initialPassword;

    // --------------------------------------------------
    // PROVISION INITIAL CORPORATE ADMINISTRATOR
    // --------------------------------------------------

    @Transactional
    public CorporateAdminProvisioningResponse provisionCorporateAdmin(
            CorporateAdminProvisioningRequest request) {

        validateRequest(request);

        String corporateId = request.corporateId().trim();

        String email = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        // --------------------------------------------------
        // STEP 1: CHECK FOR EXISTING CORPORATE ADMIN
        // --------------------------------------------------

        List<UserRoleAssignment> existingAdmins =
                userRoleAssignmentRepository
                        .findByCorporateIdAndRoleCode(
                                corporateId,
                                CORPORATE_ADMIN
                        );

        if (!existingAdmins.isEmpty()) {

            if (existingAdmins.size() > 1) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Multiple corporate administrators already exist"
                );
            }

            UserRoleAssignment assignment =
                    existingAdmins.get(0);

            AppUser existingUser =
                    appUserRepository
                            .findById(assignment.getUserId())
                            .orElseThrow(() ->
                                    new ResponseStatusException(
                                            HttpStatus.CONFLICT,
                                            "Corporate administrator assignment references a missing user"
                                    )
                            );

            if (!existingUser.getEmail().equalsIgnoreCase(email)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Corporate already has an administrator with a different email"
                );
            }

            return buildResponse(
                    existingUser,
                    corporateId
            );
        }

        // --------------------------------------------------
        // STEP 2: CHECK EMAIL UNIQUENESS
        // --------------------------------------------------

        if (appUserRepository.existsByEmail(email)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email is already registered"
            );
        }

        // --------------------------------------------------
        // STEP 3: CREATE CORPORATE USER
        // --------------------------------------------------

        AppUser user = new AppUser();

        user.setEmail(email);

        user.setFullName(
                request.fullName().trim()
        );

        user.setUserType(CORPORATE);

        user.setStatus(ACTIVE);

        user.setPasswordHash(
                passwordEncoder.encode(initialPassword)
        );

        AppUser savedUser =
                appUserRepository.saveAndFlush(user);

        // --------------------------------------------------
        // STEP 4: CREATE CORPORATE MEMBERSHIP
        // --------------------------------------------------

        CorporateUser membership =
                new CorporateUser();

        membership.setCorporateId(corporateId);

        membership.setUserId(savedUser.getId());

        membership.setMembershipStatus(ACTIVE);

        corporateUserRepository.save(membership);

        // --------------------------------------------------
        // STEP 5: ASSIGN CORPORATE_ADMIN ROLE
        // --------------------------------------------------

        createRoleAssignment(
                savedUser.getId(),
                corporateId,
                CORPORATE_ADMIN
        );

        // --------------------------------------------------
        // STEP 6: ASSIGN PAYMENT_MAKER ROLE
        // --------------------------------------------------

        createRoleAssignment(
                savedUser.getId(),
                corporateId,
                PAYMENT_MAKER
        );

        // --------------------------------------------------
        // STEP 7: RETURN GENERATED USER
        // --------------------------------------------------

        return buildResponse(
                savedUser,
                corporateId
        );
    }

    // --------------------------------------------------
    // CREATE ROLE ASSIGNMENT
    // --------------------------------------------------

    private void createRoleAssignment(
            String userId,
            String corporateId,
            String roleCode) {

        UserRoleAssignment assignment =
                new UserRoleAssignment();

        assignment.setUserId(userId);

        assignment.setCorporateId(corporateId);

        assignment.setRoleCode(roleCode);

        assignment.setEffectiveFrom(
                LocalDate.now()
        );

        assignment.setEffectiveTo(null);

        assignment.setScopeJson(null);

        userRoleAssignmentRepository.save(assignment);
    }

    // --------------------------------------------------
    // RESPONSE MAPPING
    // --------------------------------------------------

    private CorporateAdminProvisioningResponse buildResponse(
            AppUser user,
            String corporateId) {

        return new CorporateAdminProvisioningResponse(
                user.getId(),
                user.getEmail(),
                corporateId,
                CORPORATE_ADMIN,
                user.getStatus()
        );
    }

    // --------------------------------------------------
    // REQUEST VALIDATION
    // --------------------------------------------------

    private void validateRequest(
            CorporateAdminProvisioningRequest request) {

        if (request == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Request body is required"
            );
        }

        if (request.corporateId() == null ||
                request.corporateId().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Corporate ID is required"
            );
        }

        if (request.email() == null ||
                request.email().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Corporate administrator email is required"
            );
        }

        if (request.fullName() == null ||
                request.fullName().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Corporate administrator name is required"
            );
        }

        if (initialPassword == null ||
                initialPassword.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Initial corporate password is not configured"
            );
        }
    }
}
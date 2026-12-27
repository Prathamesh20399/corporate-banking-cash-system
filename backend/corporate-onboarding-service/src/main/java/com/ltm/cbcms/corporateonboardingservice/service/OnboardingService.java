package com.ltm.cbcms.corporateonboardingservice.service;

import com.ltm.cbcms.corporateonboardingservice.dto.OnboardingDtos.*;
import com.ltm.cbcms.corporateonboardingservice.entity.*;
import com.ltm.cbcms.corporateonboardingservice.exception.ApiException;
import com.ltm.cbcms.corporateonboardingservice.repository.CorporateProvisioningOutboxRepository;
import com.ltm.cbcms.corporateonboardingservice.repository.DocumentMetadataRepository;
import com.ltm.cbcms.corporateonboardingservice.repository.OnboardingApplicationRepository;
import com.ltm.cbcms.corporateonboardingservice.repository.ReviewDecisionRepository;
import com.ltm.cbcms.corporateonboardingservice.security.CurrentUser;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OnboardingService {

    // Bank-side onboarding roles
    private static final String BANK_CORPORATE_ADMIN =
            "BANK_CORPORATE_ADMIN";

    private static final String ONBOARDING_OFFICER =
            "BANK_ONBOARDING_OFFICER";

    private static final Set<ApplicationStatus> EDITABLE =
            EnumSet.of(
                    ApplicationStatus.DRAFT,
                    ApplicationStatus.CLARIFICATION_REQUIRED
            );

    private final OnboardingApplicationRepository appRepo;
    private final DocumentMetadataRepository docRepo;
    private final ReviewDecisionRepository decisionRepo;
    private final CorporateProvisioningOutboxRepository outboxRepository;

    // --------------------------------------------------
    // BANK CORPORATE ADMIN: CREATE APPLICATION
    // --------------------------------------------------

    @Transactional
    public ApplicationResponse create(
            CurrentUser user,
            ApplicationDetails details) {

        requireRole(user, BANK_CORPORATE_ADMIN);

        OnboardingApplication app = new OnboardingApplication();

        app.setCorporateId(newCorporateId());
        app.setApplicantUserId(user.userId());
        app.setStatus(ApplicationStatus.DRAFT);

        apply(app, details, false);

        return toResponse(appRepo.saveAndFlush(app));
    }

    // --------------------------------------------------
    // BANK CORPORATE ADMIN: UPDATE APPLICATION
    // --------------------------------------------------

    @Transactional
    public ApplicationResponse update(
            CurrentUser user,
            String id,
            UpdateApplicationRequest req) {

        OnboardingApplication app = loadOwned(user, id);

        requireEditable(app);

        if (app.getVersion() != req.expectedVersion()) {

            throw ApiException.conflict(
                    "VERSION_CONFLICT",
                    "Application was modified by someone else. Reload and try again."
            );
        }

        apply(app, req.details(), true);

        return toResponse(appRepo.saveAndFlush(app));
    }

    // --------------------------------------------------
    // BANK CORPORATE ADMIN: REGISTER DOCUMENT
    // --------------------------------------------------

    @Transactional
    public ApplicationResponse addDocument(
            CurrentUser user,
            String id,
            DocumentRequest req) {

        OnboardingApplication app = loadOwned(user, id);

        requireEditable(app);

        DocumentMetadata doc = new DocumentMetadata();

        doc.setApplicationId(id);
        doc.setDocumentType(req.documentType());
        doc.setFileName(req.fileName());
        doc.setPrivateStorageKey(req.storageKey());
        doc.setChecksum(req.checksum());
        doc.setUploadedBy(user.userId());
        doc.setScanStatus("PENDING");

        docRepo.save(doc);

        return toResponse(app);
    }

    // --------------------------------------------------
    // BANK CORPORATE ADMIN: SUBMIT APPLICATION
    // --------------------------------------------------

    @Transactional
    public ApplicationResponse submit(
            CurrentUser user,
            String id) {

        OnboardingApplication app = loadOwned(user, id);

        requireEditable(app);

        if (docRepo.findByApplicationId(id).isEmpty()) {

            throw ApiException.conflict(
                    "DOCUMENTS_REQUIRED",
                    "Add at least one document before submitting."
            );
        }

        // Resubmission after clarification creates
        // a new application review version.

        if (app.getStatus() ==
                ApplicationStatus.CLARIFICATION_REQUIRED) {

            app.setApplicationVersion(
                    app.getApplicationVersion() + 1
            );
        }

        app.setStatus(ApplicationStatus.SUBMITTED);
        app.setSubmittedBy(user.userId());
        app.setSubmittedAt(Instant.now());

        return toResponse(appRepo.saveAndFlush(app));
    }

    // --------------------------------------------------
    // BANK ONBOARDING OFFICER: REVIEW APPLICATION
    // --------------------------------------------------

    @Transactional
    public ApplicationResponse decide(
            CurrentUser user,
            String id,
            DecisionRequest req) {

        requireRole(user, ONBOARDING_OFFICER);

        OnboardingApplication app = load(id);

        if (app.getStatus() != ApplicationStatus.SUBMITTED) {

            throw ApiException.conflict(
                    "APPLICATION_STATE_CONFLICT",
                    "Only submitted applications can be reviewed."
            );
        }

        // Prevent self-approval.

        if (app.getApplicantUserId().equals(user.userId())) {

            throw ApiException.forbidden(
                    "You cannot review your own application."
            );
        }

        ApplicationStatus next = switch (req.decision()) {

            case APPROVE ->
                    ApplicationStatus.APPROVED;

            case REJECT ->
                    ApplicationStatus.REJECTED;

            case REQUEST_CLARIFICATION ->
                    ApplicationStatus.CLARIFICATION_REQUIRED;
        };

        ReviewDecision decision = new ReviewDecision();

        decision.setApplicationId(id);
        decision.setApplicationVersion(
                app.getApplicationVersion()
        );
        decision.setReviewerUserId(user.userId());
        decision.setDecision(req.decision());
        decision.setReason(req.reason());

        decision.setChecklist(
                req.checklist() == null
                        ? null
                        : String.join(",", req.checklist())
        );

        decisionRepo.save(decision);

        app.setStatus(next);
        app.setReviewedBy(user.userId());
        app.setDecisionReason(req.reason());

        // --------------------------------------------------
        // AUTOMATIC CORPORATE PROVISIONING
        // --------------------------------------------------

        if (next == ApplicationStatus.APPROVED) {

            if (!outboxRepository.existsByApplicationId(
                    app.getId())) {

                CorporateProvisioningOutbox outbox =
                        new CorporateProvisioningOutbox();

                outbox.setApplicationId(app.getId());
                outbox.setCorporateId(app.getCorporateId());
                outbox.setStatus("PENDING");
                outbox.setNextAttemptAt(Instant.now());

                outboxRepository.save(outbox);
            }
        }

        return toResponse(appRepo.saveAndFlush(app));
    }

    // --------------------------------------------------
    // VIEW APPLICATION
    // --------------------------------------------------

    @Transactional(readOnly = true)
    public ApplicationResponse get(
            CurrentUser user,
            String id) {

        OnboardingApplication app = load(id);

        boolean isBankCorporateAdmin =
                user.hasRole(BANK_CORPORATE_ADMIN);

        boolean isOnboardingOfficer =
                user.hasRole(ONBOARDING_OFFICER);

        boolean isOwner =
                app.getApplicantUserId().equals(user.userId());

        // Bank Corporate Admin can view only owned applications.
        // Bank Onboarding Officer can view applications for review.

        if (!isOnboardingOfficer &&
                !(isBankCorporateAdmin && isOwner)) {

            throw ApiException.notFound(
                    "Application not found"
            );
        }

        return toResponse(app);
    }

    // --------------------------------------------------
    // LIST APPLICATIONS
    // --------------------------------------------------

    @Transactional(readOnly = true)
    public List<ApplicationResponse> list(
            CurrentUser user,
            ApplicationStatus status) {

        List<OnboardingApplication> apps;

        // Bank officer sees applications for review.

        if (user.hasRole(ONBOARDING_OFFICER)) {

            apps = appRepo.findByStatusOrderByCreatedAtAsc(
                    status == null
                            ? ApplicationStatus.SUBMITTED
                            : status
            );

        }

        // Bank Corporate Admin sees only applications
        // created by their own user account.

        else if (user.hasRole(BANK_CORPORATE_ADMIN)) {

            if (status == null) {

                apps =
                        appRepo.findByApplicantUserIdOrderByCreatedAtDesc(
                                user.userId()
                        );

            } else {

                apps =
                        appRepo
                                .findByApplicantUserIdAndStatusOrderByCreatedAtDesc(
                                        user.userId(),
                                        status
                                );
            }

        } else {

            throw ApiException.forbidden(
                    "You are not allowed to view onboarding applications."
            );
        }

        return apps.stream()
                .map(this::toResponse)
                .toList();
    }

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    private OnboardingApplication load(String id) {

        return appRepo.findById(id)
                .orElseThrow(() ->
                        ApiException.notFound(
                                "Application not found"
                        )
                );
    }

    private OnboardingApplication loadOwned(
            CurrentUser user,
            String id) {

        requireRole(user, BANK_CORPORATE_ADMIN);

        OnboardingApplication app = load(id);

        if (!app.getApplicantUserId().equals(
                user.userId())) {

            throw ApiException.notFound(
                    "Application not found"
            );
        }

        return app;
    }

    private void requireRole(
            CurrentUser user,
            String role) {

        if (!user.hasRole(role)) {

            throw ApiException.forbidden(
                    "This action requires role " + role
            );
        }
    }

    private void requireEditable(
            OnboardingApplication app) {

        if (!EDITABLE.contains(app.getStatus())) {

            throw ApiException.conflict(
                    "APPLICATION_STATE_CONFLICT",
                    "Application cannot be changed in status "
                            + app.getStatus()
            );
        }
    }

    private void apply(
            OnboardingApplication app,
            ApplicationDetails details,
            boolean isUpdate) {

        app.setLegalName(details.legalName());

        app.setRegistrationNumber(
                details.registrationNumber()
        );

        app.setEntityType(details.entityType());

        app.setIncorporationDate(
                details.incorporationDate()
        );

        app.setRegisteredAddress(
                details.registeredAddress()
        );

        app.setOperatingAddress(
                details.operatingAddress()
        );

        app.setIndustry(details.industry());

        app.setCountryCode(details.countryCode());

        if (!isUpdate ||
                (details.taxIdentifier() != null &&
                        !details.taxIdentifier().isBlank())) {

            app.setTaxIdentifier(
                    details.taxIdentifier()
            );
        }
    }

    private String newCorporateId() {

        String id;

        do {

            id = "CORP-" +
                    UUID.randomUUID()
                            .toString()
                            .substring(0, 8)
                            .toUpperCase();

        } while (appRepo.existsByCorporateId(id));

        return id;
    }

    private static String mask(String value) {

        if (value == null || value.isBlank()) {
            return null;
        }

        return value.length() <= 4
                ? "****"
                : "****" +
                value.substring(value.length() - 4);
    }

    // --------------------------------------------------
    // RESPONSE MAPPING
    // --------------------------------------------------

    private ApplicationResponse toResponse(
            OnboardingApplication app) {

        var documents =
                docRepo.findByApplicationId(app.getId())
                        .stream()
                        .map(d ->
                                new DocumentResponse(
                                        d.getId(),
                                        d.getDocumentType(),
                                        d.getFileName(),
                                        d.getScanStatus(),
                                        d.getUploadedAt()
                                )
                        )
                        .toList();

        var decisions =
                decisionRepo
                        .findByApplicationIdOrderByDecidedAtAsc(
                                app.getId()
                        )
                        .stream()
                        .map(d ->
                                new DecisionResponse(
                                        d.getDecision().name(),
                                        d.getReason(),
                                        d.getReviewerUserId(),
                                        d.getApplicationVersion(),
                                        d.getDecidedAt()
                                )
                        )
                        .toList();

        return new ApplicationResponse(
                app.getId(),
                app.getCorporateId(),
                app.getApplicantUserId(),
                app.getLegalName(),
                app.getRegistrationNumber(),
                app.getEntityType(),
                app.getIncorporationDate(),
                app.getRegisteredAddress(),
                app.getOperatingAddress(),
                app.getIndustry(),
                mask(app.getTaxIdentifier()),
                app.getCountryCode(),
                app.getApplicationVersion(),
                app.getStatus().name(),
                app.getSubmittedAt(),
                app.getDecisionReason(),
                app.getVersion(),
                documents,
                decisions
        );
    }
}
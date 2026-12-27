import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../api/apiClient';

const BASE_URL = '/api/v1/onboarding/applications';

const EDITABLE_STATUSES = [
    'DRAFT',
    'CLARIFICATION_REQUIRED'
];

export default function OnboardingDetails({
                                              applicationId,
                                              onBack,
                                              onEdit,
                                              onRegisterDocument,
                                              onReview,
                                              currentUser
                                          }) {

    const [application, setApplication] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);


    // Fetch application details
    useEffect(() => {

        let active = true;

        async function loadApplication() {

            setLoading(true);
            setError('');
            setMessage('');
            setApplication(null);

            try {

                const response = await apiRequest(
                    `${BASE_URL}/${encodeURIComponent(applicationId)}`
                );

                if (active) {
                    setApplication(response);
                }

            } catch (err) {

                if (active) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : 'Failed to load application details.'
                    );
                }

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        }

        loadApplication();

        return () => {
            active = false;
        };

    }, [applicationId]);


    // Submit application for review
    async function handleSubmitApplication() {

        if (!application || submitting) {
            return;
        }

        // Verify Bank Corporate Admin role
        const isBankCorporateAdmin =
            currentUser?.userType === 'BANK' &&
            (
                currentUser?.roles?.some(
                    role => role.roleCode === 'BANK_CORPORATE_ADMIN'
                ) ?? false
            );

        // Verify application ownership
        const isOwner =
            application.applicantUserId === currentUser?.userId;

        // Prevent unauthorized submission
        if (!isBankCorporateAdmin || !isOwner) {
            setError(
                'You are not authorized to submit this application.'
            );
            return;
        }

        // Validate application status
        if (!EDITABLE_STATUSES.includes(application.status)) {
            setError(
                'This application cannot be submitted in its current status.'
            );
            return;
        }

        // Validate document registration
        if (!application.documents?.length) {
            setError(
                'At least one supporting document must be registered before submission.'
            );
            return;
        }

        // Ask for confirmation
        const confirmed = window.confirm(
            `Are you sure you want to submit "${application.legalName}" for review?\n\n` +
            'After submission, the application cannot be edited unless clarification is requested.'
        );

        if (!confirmed) {
            return;
        }

        setSubmitting(true);
        setError('');
        setMessage('');

        try {

            const response = await apiRequest(
                `${BASE_URL}/${encodeURIComponent(application.id)}/submit`,
                {
                    method: 'POST'
                }
            );

            if (!response?.id) {
                throw new Error(
                    'Submission response did not contain an application ID.'
                );
            }

            // Update displayed application
            setApplication(response);

            setMessage(
                'Application submitted successfully for review.'
            );

        } catch (err) {

            setError(
                err instanceof Error
                    ? err.message
                    : 'Application submission failed.'
            );

        } finally {

            setSubmitting(false);
        }
    }


    // Loading state
    if (loading) {
        return (
            <section className="card">
                <p>Loading application details...</p>
            </section>
        );
    }


    // Application unavailable
    if (!application) {
        return (
            <section className="card">

                {error && (
                    <div className="error" role="alert">
                        {error}
                    </div>
                )}

                <p>Application details are unavailable.</p>

                <button
                    type="button"
                    className="onboarding-refresh-btn"
                    onClick={onBack}
                >
                    Back to Applications
                </button>

            </section>
        );
    }


    const documents = application.documents || [];
    const decisions = application.decisions || [];


    // Verify application ownership
    const isOwner =
        application.applicantUserId === currentUser?.userId;


    // Bank Corporate Admin role
    const isBankCorporateAdmin =
        currentUser?.userType === 'BANK' &&
        (
            currentUser?.roles?.some(
                role => role.roleCode === 'BANK_CORPORATE_ADMIN'
            ) ?? false
        );


    // Bank Onboarding Officer role
    const isBankOnboardingOfficer =
        currentUser?.userType === 'BANK' &&
        (
            currentUser?.roles?.some(
                role => role.roleCode === 'BANK_ONBOARDING_OFFICER'
            ) ?? false
        );


    // Verify editable application status
    const isEditableStatus =
        EDITABLE_STATUSES.includes(application.status);


    // Bank Corporate Admin permissions
    const canEdit =
        isOwner &&
        isBankCorporateAdmin &&
        isEditableStatus;


    // Bank Corporate Admin submission permissions
    const canSubmit =
        isOwner &&
        isBankCorporateAdmin &&
        isEditableStatus;


    // Bank Onboarding Officer permissions
    const canReview =
        isBankOnboardingOfficer &&
        application.status === 'SUBMITTED' &&
        !isOwner;


    // Check document availability
    const hasDocuments = documents.length > 0;


    return (
        <>

            {/* Page Header */}
            <div className="row">

                <h1>Application Details</h1>

                <div className="buttons">

                    {/* Bank Corporate Admin: Edit Application */}
                    {canEdit && (
                        <button
                            type="button"
                            className="onboarding-view-btn"
                            onClick={() => onEdit(application)}
                            disabled={submitting}
                        >
                            Edit Application
                        </button>
                    )}


                    {/* Bank Corporate Admin: Register Document */}
                    {canEdit && (
                        <button
                            type="button"
                            className="onboarding-view-btn"
                            onClick={() => onRegisterDocument(application)}
                            disabled={submitting}
                        >
                            + Register Document
                        </button>
                    )}


                    {/* Bank Corporate Admin: Submit Application */}
                    {canSubmit && (
                        <button
                            type="button"
                            className="onboarding-view-btn"
                            onClick={handleSubmitApplication}
                            disabled={!hasDocuments || submitting}
                            title={
                                !hasDocuments
                                    ? 'Register at least one document before submission'
                                    : 'Submit application for review'
                            }
                        >
                            {submitting
                                ? 'Submitting...'
                                : 'Submit for Review'}
                        </button>
                    )}


                    {/* Bank Onboarding Officer: Review Application */}
                    {canReview && (
                        <button
                            type="button"
                            className="onboarding-view-btn"
                            onClick={() => onReview(application)}
                            disabled={submitting}
                        >
                            Review Application
                        </button>
                    )}


                    {/* Back Button */}
                    <button
                        type="button"
                        className="onboarding-refresh-btn"
                        onClick={onBack}
                        disabled={submitting}
                    >
                        Back to Applications
                    </button>

                </div>

            </div>


            {/* Success Message */}
            {message && (
                <div className="success" role="status">
                    {message}
                </div>
            )}


            {/* Error Message */}
            {error && (
                <div className="error" role="alert">
                    {error}
                </div>
            )}


            {/* Document Requirement Message */}
            {canSubmit && !hasDocuments && (
                <section className="card">

                    <p>
                        <strong>Supporting document required:</strong>
                        {' '}Register at least one document before
                        submitting this application for review.
                    </p>

                </section>
            )}


            {/* Corporate Information */}
            <section className="card">

                <h2>{application.legalName}</h2>

                <p>
                    <strong>Status: </strong>

                    <span className="badge">
                        {application.status?.replaceAll('_', ' ')}
                    </span>
                </p>

                <h3>Corporate Information</h3>

                <p>
                    <strong>Registration Number: </strong>
                    {application.registrationNumber}
                </p>

                <p>
                    <strong>Entity Type: </strong>
                    {application.entityType}
                </p>

                <p>
                    <strong>Incorporation Date: </strong>
                    {application.incorporationDate || 'Not provided'}
                </p>

                <p>
                    <strong>Registered Address: </strong>
                    {application.registeredAddress}
                </p>

                <p>
                    <strong>Operating Address: </strong>
                    {application.operatingAddress || 'Not provided'}
                </p>

                <p>
                    <strong>Industry: </strong>
                    {application.industry || 'Not provided'}
                </p>

                <p>
                    <strong>Country: </strong>
                    {application.countryCode}
                </p>

                <p>
                    <strong>Tax Identifier: </strong>
                    {application.taxIdentifierMasked || 'Not provided'}
                </p>

            </section>


            {/* Application Information */}
            <section className="card">

                <h3>Application Information</h3>

                <p>
                    <strong>Application ID: </strong>
                    {application.id}
                </p>

                <p>
                    <strong>Corporate ID: </strong>
                    {application.corporateId}
                </p>

                <p>
                    <strong>Applicant User ID: </strong>
                    {application.applicantUserId}
                </p>

                <p>
                    <strong>Application Version: </strong>
                    {application.applicationVersion}
                </p>

                <p>
                    <strong>Database Version: </strong>
                    {application.version}
                </p>

                <p>
                    <strong>Submitted At: </strong>
                    {application.submittedAt || 'Not submitted'}
                </p>

                <p>
                    <strong>Decision Reason: </strong>
                    {application.decisionReason || 'Not available'}
                </p>

            </section>


            {/* Documents */}
            <section className="card">

                <h3>Documents</h3>

                {documents.length === 0 ? (

                    <p>No documents registered.</p>

                ) : (

                    <table>

                        <thead>
                        <tr>
                            <th>Document Type</th>
                            <th>File Name</th>
                            <th>Scan Status</th>
                            <th>Uploaded At</th>
                        </tr>
                        </thead>

                        <tbody>

                        {documents.map(doc => (
                            <tr key={doc.id}>

                                <td>{doc.documentType}</td>

                                <td>{doc.fileName}</td>

                                <td>{doc.scanStatus}</td>

                                <td>{doc.uploadedAt}</td>

                            </tr>
                        ))}

                        </tbody>

                    </table>

                )}

            </section>


            {/* Review History */}
            <section className="card">

                <h3>Review History</h3>

                {decisions.length === 0 ? (

                    <p>No review decisions yet.</p>

                ) : (

                    <table>

                        <thead>
                        <tr>
                            <th>Decision</th>
                            <th>Reason</th>
                            <th>Reviewer</th>
                            <th>Decided At</th>
                        </tr>
                        </thead>

                        <tbody>

                        {decisions.map((decision, index) => (
                            <tr key={index}>

                                <td>{decision.decision}</td>

                                <td>{decision.reason}</td>

                                <td>{decision.reviewerUserId}</td>

                                <td>{decision.decidedAt}</td>

                            </tr>
                        ))}

                        </tbody>

                    </table>

                )}

            </section>

        </>
    );
}
import React, { useState } from 'react';
import { apiRequest } from '../../api/apiClient';

const BASE_URL = '/api/v1/onboarding/applications';

const DECISIONS = [
    {
        value: 'APPROVE',
        label: 'Approve Application'
    },
    {
        value: 'REJECT',
        label: 'Reject Application'
    },
    {
        value: 'REQUEST_CLARIFICATION',
        label: 'Request Clarification'
    }
];

export default function OnboardingReview({
                                             application,
                                             currentUser,
                                             onReviewed,
                                             onCancel
                                         }) {

    const [decision, setDecision] = useState('');
    const [reason, setReason] = useState('');
    const [checklistText, setChecklistText] = useState('');

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Verify reviewer role
    const isReviewer =
        currentUser?.roles?.some(
            role => role.roleCode === 'BANK_ONBOARDING_OFFICER'
        ) ?? false;

    // Verify application status
    const isSubmitted =
        application?.status === 'SUBMITTED';

    // Prevent reviewing own application
    const isOwnApplication =
        application?.applicantUserId === currentUser?.userId;

    const canReview =
        isReviewer &&
        isSubmitted &&
        !isOwnApplication;

    function handleDecisionChange(event) {
        setDecision(event.target.value);
        setError('');
    }

    function handleReasonChange(event) {
        setReason(event.target.value);
    }

    function handleChecklistChange(event) {
        setChecklistText(event.target.value);
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (loading) return;

        setError('');

        if (!canReview) {
            setError(
                'You are not authorized to review this application.'
            );
            return;
        }

        if (!decision) {
            setError('Please select a review decision.');
            return;
        }

        if (!reason.trim()) {
            setError('A review reason is required.');
            return;
        }

        if (reason.trim().length > 500) {
            setError(
                'Review reason cannot exceed 500 characters.'
            );
            return;
        }

        // Convert newline-separated checklist items into an array
        const checklist = checklistText
            .split('\n')
            .map(item => item.trim())
            .filter(Boolean);

        const confirmed = window.confirm(
            `Are you sure you want to ${decision.replaceAll('_', ' ').toLowerCase()} ` +
            `the application for "${application.legalName}"?`
        );

        if (!confirmed) return;

        setLoading(true);

        try {
            const response = await apiRequest(
                `${BASE_URL}/${encodeURIComponent(application.id)}/decisions`,
                {
                    method: 'POST',
                    body: {
                        decision,
                        reason: reason.trim(),
                        checklist
                    }
                }
            );

            if (!response?.id) {
                throw new Error(
                    'Review response did not contain an application ID.'
                );
            }

            onReviewed(response);

        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Failed to submit review decision.'
            );
        } finally {
            setLoading(false);
        }
    }

    if (!application) {
        return (
            <section className="card">
                <p>Application information is unavailable.</p>

                <button
                    type="button"
                    className="onboarding-refresh-btn"
                    onClick={onCancel}
                >
                    Back to Application
                </button>
            </section>
        );
    }

    if (!canReview) {
        return (
            <section className="card">
                <h2>Review Unavailable</h2>

                <p>
                    This application cannot be reviewed with
                    the current account or application status.
                </p>

                <button
                    type="button"
                    className="onboarding-refresh-btn"
                    onClick={onCancel}
                >
                    Back to Application
                </button>
            </section>
        );
    }

    return (
        <>
            <div className="row">
                <h1>Review Corporate Application</h1>

                <button
                    type="button"
                    className="onboarding-refresh-btn"
                    onClick={onCancel}
                    disabled={loading}
                >
                    Back to Application
                </button>
            </div>

            <section className="card">
                <h2>{application.legalName}</h2>

                <p>
                    <strong>Application ID: </strong>
                    {application.id}
                </p>

                <p>
                    <strong>Corporate ID: </strong>
                    {application.corporateId}
                </p>

                <p>
                    <strong>Registration Number: </strong>
                    {application.registrationNumber}
                </p>

                <p>
                    <strong>Application Version: </strong>
                    {application.applicationVersion}
                </p>

                <p>
                    <strong>Status: </strong>

                    <span className="badge">
                        {application.status}
                    </span>
                </p>
            </section>

            <section className="card">
                <h2>Review Decision</h2>

                <p>
                    Select a decision and provide the reason.
                    Checklist items are optional.
                </p>

                {error && (
                    <div className="error" role="alert">
                        {error}
                    </div>
                )}

                <form className="form" onSubmit={handleSubmit}>

                    <label>
                        Decision *

                        <select
                            className="onboarding-status-select"
                            value={decision}
                            onChange={handleDecisionChange}
                            required
                        >
                            <option value="">
                                Select a decision
                            </option>

                            {DECISIONS.map(option => (
                                <option
                                    key={option.value}
                                    value={option.value}
                                >
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Review Reason *

                        <textarea
                            value={reason}
                            onChange={handleReasonChange}
                            maxLength={500}
                            rows={4}
                            required
                            placeholder="Enter the reason for your decision"
                        />
                    </label>

                    <label>
                        Review Checklist (Optional)

                        <textarea
                            value={checklistText}
                            onChange={handleChecklistChange}
                            rows={5}
                            placeholder={
                                'Enter one checklist item per line\n' +
                                'Example:\n' +
                                'Corporate registration reviewed\n' +
                                'Supporting documents checked'
                            }
                        />
                    </label>

                    <p>
                        Enter each checklist item on a separate line.
                    </p>

                    <div className="buttons">

                        <button
                            type="submit"
                            className="onboarding-view-btn"
                            disabled={loading}
                        >
                            {loading
                                ? 'Submitting Decision...'
                                : 'Submit Review Decision'}
                        </button>

                        <button
                            type="button"
                            className="onboarding-refresh-btn"
                            onClick={onCancel}
                            disabled={loading}
                        >
                            Cancel
                        </button>

                    </div>

                </form>
            </section>
        </>
    );
}
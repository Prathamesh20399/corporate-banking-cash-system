import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../api/apiClient';

const BASE_URL = '/api/v1/onboarding/applications';

const STATUSES = [
    'DRAFT',
    'SUBMITTED',
    'CLARIFICATION_REQUIRED',
    'APPROVED',
    'REJECTED'
];

export default function OnboardingList({
                                           onSelect,
                                           currentUser
                                       }) {

    const [applications, setApplications] = useState([]);
    const [status, setStatus] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');


    // Verify Bank Corporate Admin role
    const isBankCorporateAdmin =
        currentUser?.userType === 'BANK' &&
        (
            currentUser?.roles?.some(
                role => role.roleCode === 'BANK_CORPORATE_ADMIN'
            ) ?? false
        );


    // Verify Bank Onboarding Officer role
    const isBankOnboardingOfficer =
        currentUser?.userType === 'BANK' &&
        (
            currentUser?.roles?.some(
                role => role.roleCode === 'BANK_ONBOARDING_OFFICER'
            ) ?? false
        );


    // Only authorized bank users can access onboarding
    const canViewApplications =
        isBankCorporateAdmin ||
        isBankOnboardingOfficer;


    // Fetch applications
    useEffect(() => {

        let active = true;

        async function loadApplications() {

            // Prevent unauthorized API requests
            if (!canViewApplications) {
                setApplications([]);
                setError('');
                setLoading(false);
                return;
            }

            setLoading(true);
            setError('');
            setApplications([]);

            try {

                // Apply filtering at database level
                const query = status
                    ? `?status=${encodeURIComponent(status)}`
                    : '';

                const response = await apiRequest(
                    `${BASE_URL}${query}`
                );

                if (!active) return;

                if (!Array.isArray(response)) {
                    throw new Error(
                        'Invalid response received from Onboarding Service'
                    );
                }

                // Backend handles status and ownership filtering
                setApplications(response);

            } catch (err) {

                if (!active) return;

                setError(
                    err instanceof Error
                        ? err.message
                        : 'Failed to load onboarding applications.'
                );

                setApplications([]);

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        }

        loadApplications();

        return () => {
            active = false;
        };

    }, [status, refreshKey, canViewApplications]);


    // Handle status filter
    function handleStatusChange(event) {
        setStatus(event.target.value);
    }


    // Refresh application list
    function handleRefresh() {
        setRefreshKey(previous => previous + 1);
    }


    // Empty list message
    function getEmptyMessage() {

        if (!status) {
            return 'No corporate onboarding applications found.';
        }

        const formattedStatus = status.replaceAll('_', ' ');

        return `No applications found with status "${formattedStatus}".`;
    }


    // Unauthorized access
    if (!canViewApplications) {
        return (
            <section className="card">

                <h2>Access Restricted</h2>

                <div className="error" role="alert">
                    You do not have permission to access
                    bank corporate onboarding applications.
                </div>

            </section>
        );
    }


    return (
        <>

            <h1>Corporate Onboarding</h1>

            <section className="card">

                <div className="row">

                    <h2>Applications</h2>

                    <button
                        type="button"
                        className="onboarding-refresh-btn"
                        onClick={handleRefresh}
                        disabled={loading}
                    >
                        {loading ? 'Loading...' : 'Refresh'}
                    </button>

                </div>


                {/* Status Filter */}
                <label>
                    Filter by status

                    <select
                        className="onboarding-status-select"
                        value={status}
                        onChange={handleStatusChange}
                        disabled={loading}
                    >
                        <option value="">
                            All Applications
                        </option>

                        {STATUSES.map(s => (
                            <option key={s} value={s}>
                                {s.replaceAll('_', ' ')}
                            </option>
                        ))}

                    </select>
                </label>


                {/* Loading */}
                {loading && (
                    <p>Loading applications...</p>
                )}


                {/* Error */}
                {error && (
                    <div className="error" role="alert">
                        {error}
                    </div>
                )}


                {/* Empty List */}
                {!loading && !error && applications.length === 0 && (
                    <div className="card">
                        <p>{getEmptyMessage()}</p>
                    </div>
                )}


                {/* Application List */}
                {!loading && !error && applications.length > 0 && (
                    <>

                        <p>
                            Showing {applications.length} application(s)
                            {status
                                ? ` with status ${status.replaceAll('_', ' ')}`
                                : ''}
                        </p>

                        <table>

                            <thead>
                            <tr>
                                <th>Legal Name</th>
                                <th>Registration Number</th>
                                <th>Country</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                            </thead>

                            <tbody>

                            {applications.map(application => (

                                <tr key={application.id}>

                                    <td>
                                        {application.legalName}
                                    </td>

                                    <td>
                                        {application.registrationNumber}
                                    </td>

                                    <td>
                                        {application.countryCode}
                                    </td>

                                    <td>
                                            <span className="badge">
                                                {application.status?.replaceAll('_', ' ')}
                                            </span>
                                    </td>

                                    <td>
                                        <button
                                            type="button"
                                            className="onboarding-view-btn"
                                            onClick={() => onSelect(application.id)}
                                        >
                                            View Details →
                                        </button>
                                    </td>

                                </tr>

                            ))}

                            </tbody>

                        </table>

                    </>
                )}

            </section>

        </>
    );
}
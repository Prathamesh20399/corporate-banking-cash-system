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

export default function OnboardingList({ onSelect }) {

    const [applications, setApplications] = useState([]);
    const [status, setStatus] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {

        let active = true;

        async function loadApplications() {

            setLoading(true);
            setError('');
            setApplications([]);

            try {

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

                // Apply the selected status filter to the response.
                const filteredApplications = status
                    ? response.filter(
                        application => application.status === status
                    )
                    : response;

                setApplications(filteredApplications);

            } catch (err) {

                if (!active) return;

                setError(err.message);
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

    }, [status, refreshKey]);

    function handleStatusChange(event) {
        setStatus(event.target.value);
    }

    function handleRefresh() {
        setRefreshKey(previous => previous + 1);
    }

    function getEmptyMessage() {

        if (!status) {
            return 'No corporate onboarding applications found.';
        }

        const formattedStatus = status.replaceAll('_', ' ');

        return `No applications found with status "${formattedStatus}".`;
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

                <label>
                    Filter by status

                    <select
                        className="onboarding-status-select"
                        value={status}
                        onChange={handleStatusChange}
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

                {loading && (
                    <p>Loading applications...</p>
                )}

                {error && (
                    <div className="error" role="alert">
                        {error}
                    </div>
                )}

                {!loading && !error && applications.length === 0 && (
                    <div className="card">
                        <p>{getEmptyMessage()}</p>
                    </div>
                )}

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
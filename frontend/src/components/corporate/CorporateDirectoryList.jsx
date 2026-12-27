import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../api/apiClient';

const BASE_URL = '/api/v1/corporates';

const DIRECTORY_VIEWS = {
    ACTIVE: {
        label: 'Active Corporates',
        endpoint: BASE_URL
    },
    PENDING_ACTIVATION: {
        label: 'Pending Activation',
        endpoint: `${BASE_URL}/pending-activation`
    }
};

export default function CorporateDirectoryList({ onSelect }) {

    const [corporates, setCorporates] = useState([]);
    const [view, setView] = useState('PENDING_ACTIVATION');
    const [refreshKey, setRefreshKey] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {

        let active = true;

        async function loadCorporates() {

            setLoading(true);
            setError('');
            setCorporates([]);

            try {

                const response = await apiRequest(
                    DIRECTORY_VIEWS[view].endpoint
                );

                if (!active) return;

                if (!Array.isArray(response)) {
                    throw new Error(
                        'Invalid response received from Corporate Directory Service.'
                    );
                }

                setCorporates(response);

            } catch (err) {

                if (!active) return;

                setError(
                    err instanceof Error
                        ? err.message
                        : 'Failed to load corporate records.'
                );

                setCorporates([]);

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        }

        loadCorporates();

        return () => {
            active = false;
        };

    }, [view, refreshKey]);


    function handleRefresh() {
        setRefreshKey(previous => previous + 1);
    }


    return (
        <>

            <h1>Corporate Directory</h1>

            <section className="card">

                <div className="row">

                    <h2>Corporate Organizations</h2>

                    <button
                        type="button"
                        className="onboarding-refresh-btn"
                        onClick={handleRefresh}
                        disabled={loading}
                    >
                        {loading ? 'Loading...' : 'Refresh'}
                    </button>

                </div>


                {/* Directory View Selection */}
                <label>
                    Corporate Status

                    <select
                        className="onboarding-status-select"
                        value={view}
                        onChange={event => setView(event.target.value)}
                        disabled={loading}
                    >
                        {Object.entries(DIRECTORY_VIEWS).map(
                            ([key, option]) => (
                                <option key={key} value={key}>
                                    {option.label}
                                </option>
                            )
                        )}
                    </select>
                </label>


                {/* Loading */}
                {loading && (
                    <p>Loading corporate records...</p>
                )}


                {/* Error */}
                {error && (
                    <div className="error" role="alert">
                        {error}
                    </div>
                )}


                {/* Empty List */}
                {!loading && !error && corporates.length === 0 && (
                    <p>
                        No corporate records found for
                        {' '}{DIRECTORY_VIEWS[view].label}.
                    </p>
                )}


                {/* Corporate Records */}
                {!loading && !error && corporates.length > 0 && (
                    <>

                        <p>
                            Showing {corporates.length} corporate(s)
                        </p>

                        <table>

                            <thead>
                            <tr>
                                <th>Corporate ID</th>
                                <th>Legal Name</th>
                                <th>Registration Reference</th>
                                <th>Country</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                            </thead>

                            <tbody>

                            {corporates.map(corporate => (

                                <tr key={corporate.id}>

                                    <td>{corporate.id}</td>

                                    <td>{corporate.legalName}</td>

                                    <td>{corporate.registrationRef}</td>

                                    <td>{corporate.countryCode}</td>

                                    <td>
                                            <span className="badge">
                                                {corporate.status?.replaceAll('_', ' ')}
                                            </span>
                                    </td>

                                    <td>
                                        <button
                                            type="button"
                                            className="onboarding-view-btn"
                                            onClick={() => onSelect(corporate.id)}
                                        >
                                            View Details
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
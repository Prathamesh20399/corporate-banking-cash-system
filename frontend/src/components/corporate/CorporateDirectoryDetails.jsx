import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../api/apiClient';

const BASE_URL = '/api/v1/corporates';

function getActivationError(err) {
    const status = err?.status ?? err?.statusCode ?? err?.response?.status;

    const messages = {
        400: 'Invalid activation request. Check the administrator email and full name.',
        401: 'Your session is missing, invalid, or expired. Please log in again.',
        403: 'You are not authorized to activate this corporate.',
        404: 'Corporate record not found.',
        409: 'Activation conflict. The corporate may no longer be pending activation, or administrator provisioning conflicts with existing data.',
        500: 'Activation failed because of a backend error.',
        502: 'Activation failed because a downstream service is unavailable or returned an invalid response.',
        503: 'Activation service is temporarily unavailable.'
    };

    if (messages[status]) {
        return messages[status];
    }

    const message =
        err instanceof Error
            ? err.message
            : 'Corporate activation failed.';

    const matchedStatus = message.match(/\b(400|401|403|404|409|500|502|503)\b/);

    if (matchedStatus && messages[Number(matchedStatus[1])]) {
        return messages[Number(matchedStatus[1])];
    }

    return message;
}

export default function CorporateDirectoryDetails({
                                                      corporateId,
                                                      currentUser,
                                                      onBack
                                                  }) {

    const [corporate, setCorporate] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);

    const [showActivationForm, setShowActivationForm] = useState(false);

    const [adminEmail, setAdminEmail] = useState('');
    const [adminFullName, setAdminFullName] = useState('');

    const [activating, setActivating] = useState(false);
    const [activationError, setActivationError] = useState('');
    const [activationResult, setActivationResult] = useState(null);
    const [copyMessage, setCopyMessage] = useState('');

    const isBankCorporateAdmin =
        currentUser?.userType === 'BANK' &&
        (
            currentUser?.roles?.some(
                role => role.roleCode === 'BANK_CORPORATE_ADMIN'
            ) ?? false
        );

    const canActivate =
        isBankCorporateAdmin &&
        corporate?.status === 'PENDING_ACTIVATION';


    // Fetch corporate details
    useEffect(() => {

        let active = true;

        async function loadCorporate() {

            setLoading(true);
            setError('');
            setCorporate(null);

            try {

                const response = await apiRequest(
                    `${BASE_URL}/${encodeURIComponent(corporateId)}`
                );

                if (!active) return;

                if (!response?.id) {
                    throw new Error(
                        'Invalid corporate details response.'
                    );
                }

                setCorporate(response);

            } catch (err) {

                if (!active) return;

                setError(
                    err instanceof Error
                        ? err.message
                        : 'Failed to load corporate details.'
                );

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        }

        loadCorporate();

        return () => {
            active = false;
        };

    }, [corporateId, refreshKey]);


    function handleRefresh() {

        if (activating || activationResult) return;

        setRefreshKey(previous => previous + 1);
    }


    function handleOpenActivation() {

        if (!canActivate || activating) return;

        setAdminEmail('');
        setAdminFullName('');
        setActivationError('');
        setCopyMessage('');

        setShowActivationForm(true);
    }


    function handleCancelActivation() {

        if (activating) return;

        setShowActivationForm(false);

        setAdminEmail('');
        setAdminFullName('');
        setActivationError('');
    }


    async function handleActivate(event) {

        event.preventDefault();

        if (activating || activationResult) return;

        setActivationError('');

        if (!canActivate) {
            setActivationError(
                'You are not authorized to activate this corporate.'
            );
            return;
        }

        const email = adminEmail.trim();
        const fullName = adminFullName.trim();

        if (!email || !fullName) {
            setActivationError(
                'Administrator email and full name are required.'
            );
            return;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            setActivationError(
                'Enter a valid administrator email address.'
            );
            return;
        }

        const confirmed = window.confirm(
            `Activate "${corporate.legalName}" and provision its initial corporate administrator?\n\n` +
            `Administrator: ${fullName}\n` +
            `Email: ${email}`
        );

        if (!confirmed) return;

        setActivating(true);

        try {

            const response = await apiRequest(
                `${BASE_URL}/${encodeURIComponent(corporate.id)}/activate`,
                {
                    method: 'POST',
                    body: {
                        adminEmail: email,
                        adminFullName: fullName
                    }
                }
            );

            if (
                response?.corporateId !== corporate.id ||
                response?.corporateStatus !== 'ACTIVE' ||
                !response?.userId ||
                !response?.email ||
                !response?.initialPassword
            ) {
                throw new Error(
                    'Activation returned an incomplete or unexpected response. ' +
                    'Verify the corporate status before retrying.'
                );
            }

            // Keep credentials only in temporary component memory.
            setActivationResult({
                corporateId: response.corporateId,
                corporateStatus: response.corporateStatus,
                userId: response.userId,
                email: response.email,
                initialPassword: response.initialPassword
            });

            setAdminEmail('');
            setAdminFullName('');
            setShowActivationForm(false);

        } catch (err) {

            setActivationError(getActivationError(err));

        } finally {

            setActivating(false);
        }
    }


    async function handleCopyCredentials() {

        if (!activationResult) return;

        const credentialsText = [
            `Corporate ID: ${activationResult.corporateId}`,
            `User ID: ${activationResult.userId}`,
            `Email: ${activationResult.email}`,
            `Initial Password: ${activationResult.initialPassword}`
        ].join('\n');

        try {

            await navigator.clipboard.writeText(credentialsText);

            setCopyMessage(
                'Credentials copied. Clipboard contents remain available until replaced.'
            );

        } catch {

            setCopyMessage(
                'Unable to copy credentials. Use a secure manual copy instead.'
            );
        }
    }


    function handleDismissActivationResult() {

        // Remove the password and all generated credentials from React state.
        setActivationResult(null);

        setCopyMessage('');
        setActivationError('');

        setAdminEmail('');
        setAdminFullName('');

        setShowActivationForm(false);

        // Reload corporate details after dismissing the result.
        setRefreshKey(previous => previous + 1);
    }


    function handleBack() {

        if (activating) return;

        // Parent navigation unmounts this component,
        // clearing temporary activation credentials.
        onBack();
    }


    if (loading && !activationResult) {
        return (
            <section className="card">
                <p>Loading corporate details...</p>
            </section>
        );
    }


    if ((error || !corporate) && !activationResult) {
        return (
            <section className="card">

                <h2>Corporate Details</h2>

                <div className="error" role="alert">
                    {error || 'Corporate record unavailable.'}
                </div>

                <div className="buttons">

                    <button
                        type="button"
                        className="onboarding-refresh-btn"
                        onClick={handleRefresh}
                    >
                        Retry
                    </button>

                    <button
                        type="button"
                        className="onboarding-refresh-btn"
                        onClick={handleBack}
                    >
                        Back to Corporate Directory
                    </button>

                </div>

            </section>
        );
    }


    return (
        <>

            {/* Activation success result */}
            {activationResult ? (

                <section className="card">

                    <h1>Corporate Activated Successfully</h1>

                    <div className="success" role="status">
                        The corporate has been activated and
                        initial administrator provisioning has completed.
                    </div>

                    <p>
                        <strong>Corporate ID: </strong>
                        {activationResult.corporateId}
                    </p>

                    <p>
                        <strong>Corporate Status: </strong>
                        {activationResult.corporateStatus}
                    </p>

                    <p>
                        <strong>Generated User ID: </strong>
                        {activationResult.userId}
                    </p>

                    <p>
                        <strong>Corporate Administrator Email: </strong>
                        {activationResult.email}
                    </p>

                    <p>
                        <strong>Initial Password: </strong>
                        <code>{activationResult.initialPassword}</code>
                    </p>

                    <p>
                        <strong>Development environment only:</strong>
                        {' '}Copy the credentials before dismissing this
                        result. The password will not be displayed again
                        by this frontend.
                    </p>

                    {copyMessage && (
                        <p role="status">{copyMessage}</p>
                    )}

                    <div className="buttons">

                        <button
                            type="button"
                            className="onboarding-view-btn"
                            onClick={handleCopyCredentials}
                        >
                            Copy Credentials
                        </button>

                        <button
                            type="button"
                            className="onboarding-refresh-btn"
                            onClick={handleDismissActivationResult}
                        >
                            Done
                        </button>

                    </div>

                </section>

            ) : (

                <>

                    {/* Corporate header */}
                    <div className="row">

                        <h1>Corporate Details</h1>

                        <div className="buttons">

                            {canActivate && !showActivationForm && (
                                <button
                                    type="button"
                                    className="onboarding-view-btn"
                                    onClick={handleOpenActivation}
                                >
                                    Activate Corporate
                                </button>
                            )}

                            <button
                                type="button"
                                className="onboarding-refresh-btn"
                                onClick={handleRefresh}
                                disabled={activating}
                            >
                                Refresh
                            </button>

                            <button
                                type="button"
                                className="onboarding-refresh-btn"
                                onClick={handleBack}
                                disabled={activating}
                            >
                                Back to Corporate Directory
                            </button>

                        </div>

                    </div>


                    {/* Corporate information */}
                    <section className="card">

                        <h2>{corporate.legalName}</h2>

                        <p>
                            <strong>Status: </strong>

                            <span className="badge">
                                {corporate.status?.replaceAll('_', ' ')}
                            </span>
                        </p>

                        <h3>Corporate Information</h3>

                        <p>
                            <strong>Corporate ID: </strong>
                            {corporate.id}
                        </p>

                        <p>
                            <strong>Legal Name: </strong>
                            {corporate.legalName}
                        </p>

                        <p>
                            <strong>Registration Reference: </strong>
                            {corporate.registrationRef}
                        </p>

                        <p>
                            <strong>Country Code: </strong>
                            {corporate.countryCode}
                        </p>

                        <p>
                            <strong>Corporate Status: </strong>
                            {corporate.status?.replaceAll('_', ' ')}
                        </p>

                    </section>


                    {/* Pending activation information */}
                    {corporate.status === 'PENDING_ACTIVATION' && (
                        <section className="card">

                            <h3>Activation Pending</h3>

                            <p>
                                This corporate has been provisioned
                                in Corporate Directory but is not yet active.
                            </p>

                        </section>
                    )}


                    {/* Activation form */}
                    {showActivationForm && canActivate && (

                        <section className="card">

                            <h2>Activate Corporate</h2>

                            <p>
                                Activating this corporate will request
                                provisioning of its initial corporate
                                administrator through the backend.
                            </p>

                            {activationError && (
                                <div className="error" role="alert">
                                    {activationError}
                                </div>
                            )}

                            <form
                                className="form"
                                onSubmit={handleActivate}
                            >

                                <label>
                                    Corporate Administrator Email *

                                    <input
                                        type="email"
                                        value={adminEmail}
                                        onChange={event =>
                                            setAdminEmail(event.target.value)
                                        }
                                        autoComplete="off"
                                        maxLength={254}
                                        required
                                        disabled={activating}
                                        placeholder="admin@example.com"
                                    />
                                </label>

                                <label>
                                    Corporate Administrator Full Name *

                                    <input
                                        type="text"
                                        value={adminFullName}
                                        onChange={event =>
                                            setAdminFullName(event.target.value)
                                        }
                                        maxLength={200}
                                        required
                                        disabled={activating}
                                        placeholder="Corporate Administrator Name"
                                    />
                                </label>

                                <div className="buttons">

                                    <button
                                        type="submit"
                                        className="onboarding-view-btn"
                                        disabled={activating}
                                    >
                                        {activating
                                            ? 'Activating Corporate...'
                                            : 'Activate'}
                                    </button>

                                    <button
                                        type="button"
                                        className="onboarding-refresh-btn"
                                        onClick={handleCancelActivation}
                                        disabled={activating}
                                    >
                                        Cancel
                                    </button>

                                </div>

                            </form>

                        </section>

                    )}

                    {/* Activation errors remain visible after failed requests */}
                    {activationError && !showActivationForm && (
                        <div className="error" role="alert">
                            {activationError}
                        </div>
                    )}

                </>

            )}

        </>
    );
}
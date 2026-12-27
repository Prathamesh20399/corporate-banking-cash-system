import React, { useState } from 'react';

import {
    apiRequest,
    setAccessToken,
    clearAccessToken
} from './api/apiClient';

import OnboardingList from './components/onboarding/OnboardingList';
import OnboardingDetails from './components/onboarding/OnboardingDetails';
import OnboardingForm from './components/onboarding/OnboardingForm';
import OnboardingDocumentForm from './components/onboarding/OnboardingDocumentForm';
import OnboardingReview from './components/onboarding/OnboardingReview';


const NAV_ITEMS = [
    'Overview',
    'Corporate Onboarding',
    'Accounts',
    'Transfers',
    'Approvals'
];


export default function App() {

    // Authentication and navigation state
    const [me, setMe] = useState(null);
    const [page, setPage] = useState('Overview');

    const [credentials, setCredentials] = useState({
        email: '',
        password: ''
    });

    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);


    // Corporate Onboarding state
    const [selectedApplicationId, setSelectedApplicationId] = useState(null);

    const [showOnboardingForm, setShowOnboardingForm] = useState(false);

    const [editingApplication, setEditingApplication] = useState(null);


    // Document registration state
    const [showDocumentForm, setShowDocumentForm] = useState(false);


    // Application review state
    const [showReviewForm, setShowReviewForm] = useState(false);

    const [reviewingApplication, setReviewingApplication] = useState(null);


    // Reset all onboarding navigation states
    function resetOnboardingState() {

        setSelectedApplicationId(null);

        setShowOnboardingForm(false);
        setEditingApplication(null);

        setShowDocumentForm(false);

        setShowReviewForm(false);
        setReviewingApplication(null);
    }


    // Authenticate through Identity Service
    async function login(event) {

        event.preventDefault();

        if (busy) return;

        setError('');
        setBusy(true);

        try {

            const session = await apiRequest('/api/v1/auth/session', {
                method: 'POST',
                body: {
                    email: credentials.email.trim(),
                    password: credentials.password
                }
            });

            if (!session?.accessToken) {
                throw new Error(
                    'Login response did not contain an access token.'
                );
            }

            // Store JWT in memory
            setAccessToken(session.accessToken);

            // Retrieve authenticated user profile
            const profile = await apiRequest('/api/v1/me');

            if (!profile?.userId) {
                throw new Error(
                    'User profile response was incomplete.'
                );
            }

            setMe(profile);
            setPage('Overview');

            resetOnboardingState();

            setCredentials({
                email: credentials.email.trim(),
                password: ''
            });

        } catch (err) {

            clearAccessToken();
            setMe(null);

            setError(
                err instanceof Error
                    ? err.message
                    : 'Sign in failed.'
            );

        } finally {

            setBusy(false);
        }
    }


    // Client-side logout
    function logout() {

        clearAccessToken();

        setMe(null);
        setPage('Overview');

        resetOnboardingState();

        setCredentials({
            email: '',
            password: ''
        });

        setError('');
    }


    // Open existing application
    function handleApplicationSelect(applicationId) {

        setSelectedApplicationId(applicationId);

        setShowOnboardingForm(false);
        setEditingApplication(null);

        setShowDocumentForm(false);

        setShowReviewForm(false);
        setReviewingApplication(null);

        setError('');
    }


    // Return to applications list
    function handleBackToApplications() {

        resetOnboardingState();

        setError('');
    }


    // Open new application form
    function handleNewApplication() {

        resetOnboardingState();

        setShowOnboardingForm(true);

        setError('');
    }


    // Handle successful application creation
    function handleApplicationCreated(application) {

        if (!application?.id) {
            setError(
                'Application created, but the response did not contain an application ID.'
            );
            return;
        }

        setEditingApplication(null);
        setShowOnboardingForm(false);

        setShowDocumentForm(false);

        setShowReviewForm(false);
        setReviewingApplication(null);

        setSelectedApplicationId(application.id);

        setError('');
    }


    // Open existing application in edit mode
    function handleEditApplication(application) {

        if (!application?.id) {
            setError('Cannot edit an application without an application ID.');
            return;
        }

        setEditingApplication(application);

        setSelectedApplicationId(application.id);

        setShowOnboardingForm(true);

        setShowDocumentForm(false);

        setShowReviewForm(false);
        setReviewingApplication(null);

        setError('');
    }


    // Handle successful application update
    function handleApplicationUpdated(application) {

        if (!application?.id) {
            setError(
                'Application updated, but the response did not contain an application ID.'
            );
            return;
        }

        setEditingApplication(null);

        setShowOnboardingForm(false);
        setShowDocumentForm(false);

        setShowReviewForm(false);
        setReviewingApplication(null);

        setSelectedApplicationId(application.id);

        setError('');
    }


    // Cancel creating or editing an application
    function handleCancelApplication() {

        setEditingApplication(null);

        setShowOnboardingForm(false);

        setError('');

        // If editing, selectedApplicationId is preserved.
        // If creating, selectedApplicationId is null.
    }


    // Open document registration form
    function handleRegisterDocument(application) {

        if (!application?.id) {
            setError('Cannot register a document without an application ID.');
            return;
        }

        setSelectedApplicationId(application.id);

        setShowOnboardingForm(false);
        setEditingApplication(null);

        setShowDocumentForm(true);

        setShowReviewForm(false);
        setReviewingApplication(null);

        setError('');
    }


    // Handle successful document registration
    function handleDocumentRegistered(application) {

        if (!application?.id) {
            setError(
                'Document registration completed, but the response did not contain an application ID.'
            );
            return;
        }

        setShowDocumentForm(false);

        setSelectedApplicationId(application.id);

        setError('');

        // OnboardingDetails will mount again
        // and retrieve the updated document list.
    }


    // Cancel document registration
    function handleCancelDocument() {

        setShowDocumentForm(false);

        setError('');

        // Keep selectedApplicationId unchanged
        // so the user returns to application details.
    }


    // Open application review form
    function handleReviewApplication(application) {

        if (!application?.id) {
            setError('Cannot review an application without an application ID.');
            return;
        }

        setSelectedApplicationId(application.id);

        setReviewingApplication(application);
        setShowReviewForm(true);

        // Close other onboarding forms
        setShowOnboardingForm(false);
        setEditingApplication(null);

        setShowDocumentForm(false);

        setError('');
    }


    // Handle successful review decision
    function handleReviewCompleted(application) {

        if (!application?.id) {
            setError(
                'Review completed, but the response did not contain an application ID.'
            );
            return;
        }

        // Close review form
        setShowReviewForm(false);
        setReviewingApplication(null);

        // Preserve selected application
        setSelectedApplicationId(application.id);

        setError('');

        // OnboardingDetails will mount again
        // and fetch the latest application status,
        // review history, and other details.
    }


    // Cancel application review
    function handleCancelReview() {

        setShowReviewForm(false);
        setReviewingApplication(null);

        setError('');

        // Preserve selectedApplicationId
        // to return to application details.
    }


    // Handle main navigation
    function handleNavigation(item) {

        setPage(item);
        setError('');

        if (item !== 'Corporate Onboarding') {
            resetOnboardingState();
        }
    }


    // Login screen
    if (!me) {

        return (
            <div className="loginPage">

                <form className="loginBox" onSubmit={login}>

                    <div className="logo">
                        ◈ Aster Industries
                    </div>

                    <h1>Treasury Studio</h1>

                    <p>Corporate cash management</p>

                    {error && (
                        <div className="error" role="alert">
                            {error}
                        </div>
                    )}

                    <label>
                        Email

                        <input
                            type="email"
                            autoComplete="username"
                            required
                            value={credentials.email}
                            onChange={e =>
                                setCredentials(prev => ({
                                    ...prev,
                                    email: e.target.value
                                }))
                            }
                        />
                    </label>

                    <label>
                        Password

                        <input
                            type="password"
                            autoComplete="current-password"
                            required
                            value={credentials.password}
                            onChange={e =>
                                setCredentials(prev => ({
                                    ...prev,
                                    password: e.target.value
                                }))
                            }
                        />
                    </label>

                    <button
                        type="submit"
                        disabled={busy}
                    >
                        {busy ? 'Signing in...' : 'Sign in'}
                    </button>

                </form>

            </div>
        );
    }


    // Authenticated application
    return (
        <div className="shell">

            <header>

                <div className="logo">
                    ◈ Aster Industries <small>· CBCMS</small>
                </div>

                <nav aria-label="Main navigation">

                    {NAV_ITEMS.map(item => (

                        <button
                            type="button"
                            key={item}
                            className={page === item ? 'selected' : ''}
                            onClick={() => handleNavigation(item)}
                        >
                            {item}
                        </button>

                    ))}

                </nav>

                <div className="identity">

                    {me.fullName || me.email} · {me.userType}

                    <button
                        type="button"
                        onClick={logout}
                    >
                        Logout
                    </button>

                </div>

            </header>


            <main>

                {error && (
                    <div className="error" role="alert">
                        {error}
                    </div>
                )}


                {/* Overview Dashboard */}
                {page === 'Overview' && (

                    <>
                        <h1>Treasury overview</h1>

                        <div className="hero">

                            <div>
                                Welcome

                                <strong>
                                    {me.fullName || me.email}
                                </strong>
                            </div>

                        </div>

                        <div className="grid">

                            <section className="card">

                                <h2>Your profile</h2>

                                <p>{me.email}</p>

                                <div className="pills">

                                    <span>
                                        Type: {me.userType}
                                    </span>

                                    <span>
                                        Corporates: {me.memberships?.length ?? 0}
                                    </span>

                                    <span>
                                        Role grants: {me.roles?.length ?? 0}
                                    </span>

                                </div>

                            </section>


                            <section className="card">

                                <h2>Integration status</h2>

                                <p>
                                    Identity Service connected.
                                    Account balances and transfers will
                                    appear after their CBCMS services
                                    are integrated.
                                </p>

                            </section>

                        </div>
                    </>

                )}


                {/* Corporate Onboarding */}
                {page === 'Corporate Onboarding' && (

                    showReviewForm ? (

                        <OnboardingReview
                            application={reviewingApplication}
                            currentUser={me}
                            onReviewed={handleReviewCompleted}
                            onCancel={handleCancelReview}
                        />

                    ) : showDocumentForm ? (

                        <OnboardingDocumentForm
                            applicationId={selectedApplicationId}
                            onRegistered={handleDocumentRegistered}
                            onCancel={handleCancelDocument}
                        />

                    ) : showOnboardingForm ? (

                        <OnboardingForm
                            key={editingApplication?.id ?? 'new'}
                            application={editingApplication}
                            onCreated={handleApplicationCreated}
                            onUpdated={handleApplicationUpdated}
                            onCancel={handleCancelApplication}
                        />

                    ) : selectedApplicationId ? (

                        <OnboardingDetails
                            applicationId={selectedApplicationId}
                            currentUser={me}
                            onBack={handleBackToApplications}
                            onEdit={handleEditApplication}
                            onRegisterDocument={handleRegisterDocument}
                            onReview={handleReviewApplication}
                        />

                    ) : (

                        <>

                            <div className="row">

                                <button
                                    type="button"
                                    className="onboarding-view-btn"
                                    onClick={handleNewApplication}
                                >
                                    + New Application
                                </button>

                            </div>

                            <OnboardingList
                                onSelect={handleApplicationSelect}
                            />

                        </>

                    )

                )}


                {/* Accounts */}
                {page === 'Accounts' && (

                    <>
                        <h1>Corporate accounts</h1>

                        <section className="card">

                            <h2>Integration pending</h2>

                            <p>
                                Account data will be connected to
                                your CBCMS Account Service.
                                No balances are currently loaded.
                            </p>

                        </section>
                    </>

                )}


                {/* Transfers */}
                {page === 'Transfers' && (

                    <>
                        <h1>New fund transfer</h1>

                        <section className="card">

                            <h2>Integration pending</h2>

                            <p>
                                Transfers are disabled until the
                                CBCMS Payment Service and authorization
                                rules are connected.
                            </p>

                        </section>
                    </>

                )}


                {/* Approvals */}
                {page === 'Approvals' && (

                    <>
                        <h1>Transfer approvals</h1>

                        <section className="card">

                            <h2>Integration pending</h2>

                            <p>
                                Approval decisions are disabled until
                                the CBCMS approval workflow is connected.
                            </p>

                        </section>
                    </>

                )}

            </main>


            <footer>
                CBCMS · Development environment · No real money movement
            </footer>

        </div>
    );
}
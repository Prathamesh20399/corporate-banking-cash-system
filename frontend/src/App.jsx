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

import CorporateDirectoryList from './components/corporate/CorporateDirectoryList';
import CorporateDirectoryDetails from './components/corporate/CorporateDirectoryDetails';


const NAV_ITEMS = [
    'Overview',
    'Corporate Onboarding',
    'Corporate Directory',
    'Accounts',
    'Transfers',
    'Approvals'
];

const EDITABLE_STATUSES = [
    'DRAFT',
    'CLARIFICATION_REQUIRED'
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


    // --------------------------------------------------
    // Corporate Onboarding state
    // --------------------------------------------------

    const [selectedApplicationId, setSelectedApplicationId] = useState(null);

    const [showOnboardingForm, setShowOnboardingForm] = useState(false);

    const [editingApplication, setEditingApplication] = useState(null);


    // Document registration state
    const [showDocumentForm, setShowDocumentForm] = useState(false);

    const [documentApplication, setDocumentApplication] = useState(null);


    // Application review state
    const [showReviewForm, setShowReviewForm] = useState(false);

    const [reviewingApplication, setReviewingApplication] = useState(null);


    // --------------------------------------------------
    // Corporate Directory state
    // --------------------------------------------------

    const [selectedCorporateId, setSelectedCorporateId] = useState(null);


    // --------------------------------------------------
    // Role-based authorization
    // --------------------------------------------------

    const isBankCorporateAdmin =
        me?.userType === 'BANK' &&
        (
            me?.roles?.some(
                role => role.roleCode === 'BANK_CORPORATE_ADMIN'
            ) ?? false
        );


    const isBankOnboardingOfficer =
        me?.userType === 'BANK' &&
        (
            me?.roles?.some(
                role => role.roleCode === 'BANK_ONBOARDING_OFFICER'
            ) ?? false
        );


    // Authorized bank users can access onboarding
    const canAccessOnboarding =
        isBankCorporateAdmin ||
        isBankOnboardingOfficer;


    // Only Bank Corporate Admin can create applications
    const canCreateApplication =
        isBankCorporateAdmin;


    // Corporate Directory access
    // Currently enabled for the role tested with Directory APIs.
    const canAccessCorporateDirectory =
        isBankCorporateAdmin;


    // --------------------------------------------------
    // Reset onboarding state
    // --------------------------------------------------

    function resetOnboardingState() {

        setSelectedApplicationId(null);

        setShowOnboardingForm(false);
        setEditingApplication(null);

        setShowDocumentForm(false);
        setDocumentApplication(null);

        setShowReviewForm(false);
        setReviewingApplication(null);
    }


    // --------------------------------------------------
    // Reset Corporate Directory state
    // --------------------------------------------------

    function resetCorporateDirectoryState() {

        setSelectedCorporateId(null);
    }


    // --------------------------------------------------
    // Authentication
    // --------------------------------------------------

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
            resetCorporateDirectoryState();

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
        resetCorporateDirectoryState();

        setCredentials({
            email: '',
            password: ''
        });

        setError('');
    }


    // --------------------------------------------------
    // Application navigation
    // --------------------------------------------------

    // Open existing application
    function handleApplicationSelect(applicationId) {

        if (!canAccessOnboarding) {
            setError(
                'You are not authorized to access bank onboarding applications.'
            );
            return;
        }

        setSelectedApplicationId(applicationId);

        setShowOnboardingForm(false);
        setEditingApplication(null);

        setShowDocumentForm(false);
        setDocumentApplication(null);

        setShowReviewForm(false);
        setReviewingApplication(null);

        setError('');
    }


    // Return to applications list
    function handleBackToApplications() {

        resetOnboardingState();

        setError('');
    }


    // --------------------------------------------------
    // Application creation
    // --------------------------------------------------

    function handleNewApplication() {

        if (!canCreateApplication) {
            setError(
                'Only Bank Corporate Administrators can create onboarding applications.'
            );
            return;
        }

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
        setDocumentApplication(null);

        setShowReviewForm(false);
        setReviewingApplication(null);

        setSelectedApplicationId(application.id);

        setError('');
    }


    // --------------------------------------------------
    // Application editing
    // --------------------------------------------------

    function handleEditApplication(application) {

        if (!application?.id) {
            setError(
                'Cannot edit an application without an application ID.'
            );
            return;
        }

        const isOwner =
            application.applicantUserId === me?.userId;

        const isEditableStatus =
            EDITABLE_STATUSES.includes(application.status);

        if (
            !isBankCorporateAdmin ||
            !isOwner ||
            !isEditableStatus
        ) {
            setError(
                'You are not authorized to edit this application.'
            );
            return;
        }

        setEditingApplication(application);

        setSelectedApplicationId(application.id);

        setShowOnboardingForm(true);

        setShowDocumentForm(false);
        setDocumentApplication(null);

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
        setDocumentApplication(null);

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


    // --------------------------------------------------
    // Document registration
    // --------------------------------------------------

    function handleRegisterDocument(application) {

        if (!application?.id) {
            setError(
                'Cannot register a document without an application ID.'
            );
            return;
        }

        const isOwner =
            application.applicantUserId === me?.userId;

        const isEditableStatus =
            EDITABLE_STATUSES.includes(application.status);

        if (
            !isBankCorporateAdmin ||
            !isOwner ||
            !isEditableStatus
        ) {
            setError(
                'You are not authorized to register documents for this application.'
            );
            return;
        }

        setSelectedApplicationId(application.id);

        // Preserve application details for ownership/status checks
        setDocumentApplication(application);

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
        setDocumentApplication(null);

        setSelectedApplicationId(application.id);

        setError('');

        // OnboardingDetails mounts again and retrieves
        // the updated application and document list.
    }


    // Cancel document registration
    function handleCancelDocument() {

        setShowDocumentForm(false);
        setDocumentApplication(null);

        setError('');

        // Preserve selectedApplicationId to return
        // to the application details screen.
    }


    // --------------------------------------------------
    // Bank Onboarding Officer review
    // --------------------------------------------------

    function handleReviewApplication(application) {

        if (!application?.id) {
            setError(
                'Cannot review an application without an application ID.'
            );
            return;
        }

        const isOwnApplication =
            application.applicantUserId === me?.userId;

        if (
            !isBankOnboardingOfficer ||
            application.status !== 'SUBMITTED' ||
            isOwnApplication
        ) {
            setError(
                'You are not authorized to review this application.'
            );
            return;
        }

        setSelectedApplicationId(application.id);

        setReviewingApplication(application);
        setShowReviewForm(true);

        // Close other onboarding forms
        setShowOnboardingForm(false);
        setEditingApplication(null);

        setShowDocumentForm(false);
        setDocumentApplication(null);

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

        setShowReviewForm(false);
        setReviewingApplication(null);

        setSelectedApplicationId(application.id);

        setError('');

        // OnboardingDetails mounts again and retrieves
        // the latest application status and review history.
    }


    // Cancel application review
    function handleCancelReview() {

        setShowReviewForm(false);
        setReviewingApplication(null);

        setError('');

        // Preserve selectedApplicationId
        // to return to application details.
    }


    // --------------------------------------------------
    // Corporate Directory navigation
    // --------------------------------------------------

    function handleCorporateSelect(corporateId) {

        if (!canAccessCorporateDirectory) {
            setError(
                'You are not authorized to access Corporate Directory.'
            );
            return;
        }

        if (!corporateId) {
            setError(
                'Cannot open corporate details without a corporate ID.'
            );
            return;
        }

        setSelectedCorporateId(corporateId);

        setError('');
    }


    // Return to Corporate Directory list
    function handleBackToCorporateDirectory() {

        setSelectedCorporateId(null);

        setError('');
    }


    // --------------------------------------------------
    // Main navigation
    // --------------------------------------------------

    function handleNavigation(item) {

        if (
            item === 'Corporate Onboarding' &&
            !canAccessOnboarding
        ) {
            setError(
                'You do not have permission to access bank corporate onboarding.'
            );
            return;
        }

        if (
            item === 'Corporate Directory' &&
            !canAccessCorporateDirectory
        ) {
            setError(
                'You do not have permission to access Corporate Directory.'
            );
            return;
        }

        setPage(item);
        setError('');

        if (item !== 'Corporate Onboarding') {
            resetOnboardingState();
        }

        if (item !== 'Corporate Directory') {
            resetCorporateDirectoryState();
        }
    }


    // --------------------------------------------------
    // Login screen
    // --------------------------------------------------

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
                                setCredentials(previous => ({
                                    ...previous,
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
                                setCredentials(previous => ({
                                    ...previous,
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


    // --------------------------------------------------
    // Authenticated application
    // --------------------------------------------------

    return (
        <div className="shell">

            <header>

                <div className="logo">
                    ◈ Aster Industries <small>· CBCMS</small>
                </div>

                <nav aria-label="Main navigation">

                    {NAV_ITEMS.filter(item => {

                        if (item === 'Corporate Onboarding') {
                            return canAccessOnboarding;
                        }

                        if (item === 'Corporate Directory') {
                            return canAccessCorporateDirectory;
                        }

                        return true;

                    }).map(item => (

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

                    !canAccessOnboarding ? (

                        <section className="card">

                            <h2>Access Restricted</h2>

                            <div className="error" role="alert">
                                You do not have permission to access
                                bank corporate onboarding.
                            </div>

                        </section>

                    ) : showReviewForm ? (

                        <OnboardingReview
                            application={reviewingApplication}
                            currentUser={me}
                            onReviewed={handleReviewCompleted}
                            onCancel={handleCancelReview}
                        />

                    ) : showDocumentForm ? (

                        <OnboardingDocumentForm
                            applicationId={selectedApplicationId}
                            application={documentApplication}
                            currentUser={me}
                            onRegistered={handleDocumentRegistered}
                            onCancel={handleCancelDocument}
                        />

                    ) : showOnboardingForm ? (

                        <OnboardingForm
                            key={editingApplication?.id ?? 'new'}
                            application={editingApplication}
                            currentUser={me}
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

                            {/* New Application: Bank Corporate Admin only */}
                            {canCreateApplication && (

                                <div className="row">

                                    <button
                                        type="button"
                                        className="onboarding-view-btn"
                                        onClick={handleNewApplication}
                                    >
                                        + New Application
                                    </button>

                                </div>

                            )}

                            <OnboardingList
                                onSelect={handleApplicationSelect}
                                currentUser={me}
                            />

                        </>

                    )

                )}


                {/* Corporate Directory */}
                {page === 'Corporate Directory' && (

                    !canAccessCorporateDirectory ? (

                        <section className="card">

                            <h2>Access Restricted</h2>

                            <div className="error" role="alert">
                                You do not have permission to access
                                Corporate Directory.
                            </div>

                        </section>

                    ) : selectedCorporateId ? (

                        <CorporateDirectoryDetails
                            corporateId={selectedCorporateId}
                            currentUser={me}
                            onBack={handleBackToCorporateDirectory}
                        />

                    ) : (

                        <CorporateDirectoryList
                            onSelect={handleCorporateSelect}
                        />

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
import React, { useState } from 'react';
import { apiRequest } from '../../api/apiClient';

const BASE_URL = '/api/v1/onboarding/applications';

const INITIAL_FORM = {
    documentType: '',
    fileName: '',
    storageKey: '',
    checksum: ''
};

export default function OnboardingDocumentForm({
                                                   applicationId,
                                                   onRegistered,
                                                   onCancel
                                               }) {

    const [form, setForm] = useState({ ...INITIAL_FORM });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    function handleChange(event) {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: value
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (loading) return;

        setLoading(true);
        setError('');

        try {
            const payload = {
                documentType: form.documentType.trim(),
                fileName: form.fileName.trim(),
                storageKey: form.storageKey.trim(),
                checksum: form.checksum.trim() || null
            };

            const response = await apiRequest(
                `${BASE_URL}/${encodeURIComponent(applicationId)}/documents`,
                {
                    method: 'POST',
                    body: payload
                }
            );

            onRegistered(response);

        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Document registration failed.'
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <div className="row">

                <h1>Register Supporting Document</h1>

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

                <h2>Document Information</h2>

                <p>
                    Register metadata for a supporting document
                    associated with this corporate onboarding application.
                </p>

                <p>
                    <strong>Application ID:</strong> {applicationId}
                </p>

                <p>
                    <strong>Note:</strong> This form registers a reference
                    to an existing document. It does not upload the
                    document itself.
                </p>

                {error && (
                    <div className="error" role="alert">
                        {error}
                    </div>
                )}

                <form className="form" onSubmit={handleSubmit}>

                    <label>
                        Document Type *

                        <input
                            type="text"
                            name="documentType"
                            value={form.documentType}
                            onChange={handleChange}
                            maxLength={50}
                            placeholder="e.g. CERTIFICATE_OF_INCORPORATION"
                            required
                        />
                    </label>

                    <label>
                        File Name *

                        <input
                            type="text"
                            name="fileName"
                            value={form.fileName}
                            onChange={handleChange}
                            maxLength={255}
                            placeholder="e.g. incorporation_certificate.pdf"
                            required
                        />
                    </label>

                    <label>
                        Storage Key *

                        <input
                            type="text"
                            name="storageKey"
                            value={form.storageKey}
                            onChange={handleChange}
                            maxLength={255}
                            placeholder="Enter the existing document storage reference"
                            required
                        />
                    </label>

                    <label>
                        Checksum (Optional)

                        <input
                            type="text"
                            name="checksum"
                            value={form.checksum}
                            onChange={handleChange}
                            maxLength={128}
                            placeholder="Document checksum, if available"
                        />
                    </label>

                    <div className="buttons">

                        <button
                            type="submit"
                            disabled={loading}
                        >
                            {loading
                                ? 'Registering Document...'
                                : 'Register Document'}
                        </button>

                        <button
                            type="button"
                            className="outline"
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
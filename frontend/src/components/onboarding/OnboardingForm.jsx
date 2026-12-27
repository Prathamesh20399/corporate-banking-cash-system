import React, { useState } from 'react';
import { apiRequest } from '../../api/apiClient';

const BASE_URL = '/api/v1/onboarding/applications';

const INITIAL_FORM = {
    legalName: '',
    registrationNumber: '',
    entityType: '',
    incorporationDate: '',
    registeredAddress: '',
    operatingAddress: '',
    industry: '',
    taxIdentifier: '',
    countryCode: 'IN'
};

export default function OnboardingForm({
                                           application = null,
                                           onCreated,
                                           onUpdated,
                                           onCancel
                                       }) {

    const isEditMode = application !== null;

    const [form, setForm] = useState(() => {

        if (!application) {
            return { ...INITIAL_FORM };
        }

        return {
            legalName: application.legalName || '',
            registrationNumber: application.registrationNumber || '',
            entityType: application.entityType || '',
            incorporationDate: application.incorporationDate || '',
            registeredAddress: application.registeredAddress || '',
            operatingAddress: application.operatingAddress || '',
            industry: application.industry || '',

            // Never populate the field with a masked identifier.
            taxIdentifier: '',

            countryCode: application.countryCode || 'IN'
        };
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    function handleChange(event) {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: name === 'countryCode'
                ? value.toUpperCase()
                : value
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (loading) return;

        setLoading(true);
        setError('');

        try {

            const details = {
                legalName: form.legalName.trim(),
                registrationNumber: form.registrationNumber.trim(),
                entityType: form.entityType.trim(),

                incorporationDate:
                    form.incorporationDate || null,

                registeredAddress:
                    form.registeredAddress.trim(),

                operatingAddress:
                    form.operatingAddress.trim() || null,

                industry:
                    form.industry.trim() || null,

                taxIdentifier:
                    form.taxIdentifier.trim() || null,

                countryCode:
                    form.countryCode.trim().toUpperCase()
            };

            let response;

            if (isEditMode) {

                response = await apiRequest(
                    `${BASE_URL}/${encodeURIComponent(application.id)}`,
                    {
                        method: 'PUT',
                        body: {
                            expectedVersion: application.version,
                            details
                        }
                    }
                );

                onUpdated(response);

            } else {

                response = await apiRequest(BASE_URL, {
                    method: 'POST',
                    body: details
                });

                onCreated(response);
            }

        } catch (err) {

            const message = err.message || 'Request failed.';

            if (
                isEditMode &&
                (message.includes('VERSION_CONFLICT') ||
                    message.includes('409'))
            ) {
                setError(
                    'This application may have changed since you opened it. ' +
                    'Return to the application details, reload the latest ' +
                    'version, and try again.'
                );
            } else {
                setError(message);
            }

        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <div className="row">

                <h1>
                    {isEditMode
                        ? 'Edit Corporate Application'
                        : 'New Corporate Application'}
                </h1>

                <button
                    type="button"
                    className="onboarding-refresh-btn"
                    onClick={onCancel}
                    disabled={loading}
                >
                    Cancel
                </button>

            </div>

            <section className="card">

                <h2>Corporate Registration Details</h2>

                {isEditMode && (
                    <p>
                        Application ID: {application.id}
                        <br />
                        Status: {application.status}
                        <br />
                        Version: {application.version}
                    </p>
                )}

                {error && (
                    <div className="error" role="alert">
                        {error}
                    </div>
                )}

                <form className="form" onSubmit={handleSubmit}>

                    <label>
                        Legal Name *
                        <input
                            name="legalName"
                            value={form.legalName}
                            onChange={handleChange}
                            maxLength={200}
                            required
                        />
                    </label>

                    <label>
                        Registration Number *
                        <input
                            name="registrationNumber"
                            value={form.registrationNumber}
                            onChange={handleChange}
                            maxLength={64}
                            required
                        />
                    </label>

                    <label>
                        Entity Type *
                        <input
                            name="entityType"
                            value={form.entityType}
                            onChange={handleChange}
                            maxLength={40}
                            required
                        />
                    </label>

                    <label>
                        Incorporation Date
                        <input
                            type="date"
                            name="incorporationDate"
                            value={form.incorporationDate}
                            onChange={handleChange}
                            max={new Date().toLocaleDateString('en-CA')}
                        />
                    </label>

                    <label>
                        Registered Address *
                        <textarea
                            name="registeredAddress"
                            value={form.registeredAddress}
                            onChange={handleChange}
                            maxLength={500}
                            required
                            rows={3}
                        />
                    </label>

                    <label>
                        Operating Address
                        <textarea
                            name="operatingAddress"
                            value={form.operatingAddress}
                            onChange={handleChange}
                            maxLength={500}
                            rows={3}
                        />
                    </label>

                    <label>
                        Industry
                        <input
                            name="industry"
                            value={form.industry}
                            onChange={handleChange}
                            maxLength={100}
                        />
                    </label>

                    <label>
                        {isEditMode
                            ? 'New Tax Identifier (optional)'
                            : 'Tax Identifier'}

                        <input
                            name="taxIdentifier"
                            value={form.taxIdentifier}
                            onChange={handleChange}
                            maxLength={64}
                            autoComplete="off"
                        />
                    </label>

                    {isEditMode && (
                        <p>
                            Leave the tax identifier blank to keep
                            the existing value.
                        </p>
                    )}

                    <label>
                        Country Code *
                        <input
                            name="countryCode"
                            value={form.countryCode}
                            onChange={handleChange}
                            maxLength={2}
                            minLength={2}
                            pattern="[A-Z]{2}"
                            title="Enter a two-letter ISO country code"
                            required
                        />
                    </label>

                    <div className="buttons">

                        <button
                            type="submit"
                            disabled={loading}
                        >
                            {loading
                                ? 'Saving...'
                                : isEditMode
                                    ? 'Save Changes'
                                    : 'Create Application'}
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
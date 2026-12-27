let accessToken = null;

export function setAccessToken(token) {
    accessToken = token;
}

export function clearAccessToken() {
    accessToken = null;
}

export async function apiRequest(
    path,
    { method = "GET", body, headers = {} } = {}
) {
    const response = await fetch(path, {
        method,
        headers: {
            ...(accessToken
                ? { Authorization: `Bearer ${accessToken}` }
                : {}),
            ...(body !== undefined
                ? { "Content-Type": "application/json" }
                : {}),
            ...headers,
        },
        ...(body !== undefined
            ? { body: JSON.stringify(body) }
            : {}),
    });

    if (!response.ok) {
        const errorText = await response.text();

        throw new Error(
            `API request failed (${response.status}): ${errorText}`
        );
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}
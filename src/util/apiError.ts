// What to tell the user about a failed request: the `error` of a query, a rejected `unwrap()`, or a Failure from
// services/session.ts.

interface ApiError {
    status?: number | string;
    data?: {detail?: unknown};
    retryAfter?: string;
}

interface ValidationProblem {
    loc?: (string | number)[];
    msg?: string;
}

// FastAPI reports a refusal as {"detail": "..."}, and a request that fails validation as
// {"detail": [{"loc": ["body", "title"], "msg": "..."}]}.
const problemsIn = (error: unknown): ValidationProblem[] => {
    const detail = (error as ApiError | undefined)?.data?.detail;
    return (Array.isArray(detail)) ? detail : [];
};

export const apiErrorMessage = (error: unknown): string => {
    const {status, data} = (error ?? {}) as ApiError;
    if (typeof data?.detail === 'string') {
        return data.detail;
    }
    const problems = problemsIn(error).map(({loc, msg}) => [loc?.slice(1).join(' '), msg].filter(Boolean).join(': '));
    if (problems.length > 0) {
        return problems.join('; ');
    }
    if (status === 'FETCH_ERROR') {
        return 'The server could not be reached';
    }
    return (typeof status === 'number') ? `The server answered with an error (${status})` : 'Something went wrong';
};

/** The problems the API found with a form's fields, by the field's name. */
export const fieldProblems = (error: unknown): Record<string, string> =>
    Object.fromEntries(problemsIn(error).flatMap(({loc, msg}) =>
        (loc?.length === 2 && loc[0] === 'body' && msg) ? [[String(loc[1]), msg]] : []));

/** The sign-in page's message, as a sentence. */
export const signInErrorMessage = (error: unknown): string => {
    const {status, retryAfter} = (error ?? {}) as ApiError;
    if (status === 429) {
        const seconds = Number(retryAfter);
        return (seconds > 0)
            ? `Too many attempts. Try again in ${seconds} second${(seconds === 1) ? '' : 's'}.`
            : 'Too many attempts. Try again later.';
    }
    return `${apiErrorMessage(error)}.`;
};

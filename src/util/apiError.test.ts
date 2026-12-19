import {apiErrorMessage, fieldProblems, signInErrorMessage} from './apiError';

const invalid = {status: 422, data: {detail: [
    {loc: ['body', 'title'], msg: 'Field required'},
    {loc: ['body', 'published'], msg: 'Input should be a valid integer'},
]}};

describe('apiErrorMessage', () => {
    test.each([
        [{status: 409, data: {detail: 'The author has books'}}, 'The author has books'],
        [invalid, 'title: Field required; published: Input should be a valid integer'],
        [{status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch'}, 'The server could not be reached'],
        [{status: 502, data: '<html>'}, 'The server answered with an error (502)'],
        [undefined, 'Something went wrong'],
    ])('%j', (error, message) => {
        expect(apiErrorMessage(error)).toBe(message);
    });
});

test('fieldProblems gives each field its own problem', () => {
    expect(fieldProblems(invalid)).toEqual({title: 'Field required', published: 'Input should be a valid integer'});
    expect(fieldProblems({status: 409, data: {detail: 'In use'}})).toEqual({});
});

describe('signInErrorMessage', () => {
    test('says how long to wait after too many attempts', () => {
        expect(signInErrorMessage({status: 429, retryAfter: '30'})).toBe('Too many attempts. Try again in 30 seconds.');
        expect(signInErrorMessage({status: 429})).toBe('Too many attempts. Try again later.');
    });

    test('otherwise gives the API\'s reason as a sentence', () => {
        expect(signInErrorMessage({status: 401, data: {detail: 'Invalid username or password'}}))
            .toBe('Invalid username or password.');
    });
});

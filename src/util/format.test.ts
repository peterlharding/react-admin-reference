import {formatDate, formatDateTime, money} from './format';

test('dates, moments in local time, and amounts', () => {
    expect(formatDate('2026-06-10')).toBe('10 Jun 2026');
    expect(formatDateTime('2026-12-12T16:52:00')).toBe('12 Dec 2026, 4:52 pm');
    expect(money(1234.5)).toBe('1,234.50');
});

test('text that is not a date is shown as it is', () => {
    expect(formatDate('someday')).toBe('someday');
});

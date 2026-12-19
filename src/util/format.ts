import {format, parseISO} from 'date-fns';

import {locale} from '../config';

const dateAs = (pattern: string) => (value: string): string => {
    const date = parseISO(value);
    return (Number.isNaN(date.getTime())) ? value : format(date, pattern);
};

/** A date as '12 Dec 2026'; text that is not a date as it is. */
export const formatDate = dateAs('d MMM yyyy');

/** A moment in local time, as '12 Dec 2026, 4:52 pm'. */
export const formatDateTime = dateAs('d MMM yyyy, h:mm aaa');

/** An amount as '1,234.50'. */
export const money = (amount: number): string =>
    amount.toLocaleString(locale, {minimumFractionDigits: 2, maximumFractionDigits: 2});

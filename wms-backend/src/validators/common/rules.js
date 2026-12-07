function isPositiveInteger(value) {
    if (typeof value !== 'number' && typeof value !== 'string') {
        return false;
    }

    if (typeof value === 'string' && !/^\d+$/.test(value)) {
        return false;
    }

    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0;
}

function isRequiredString(value, maxLength) {
    return typeof value === 'string'
        && value.trim().length > 0
        && value.length <= maxLength;
}

function isOptionalString(value, maxLength) {
    return value === undefined
        || value === null
        || (typeof value === 'string' && value.length <= maxLength);
}

function isFiniteNumber(value) {
    if (value === '' || value === null || typeof value === 'boolean') {
        return false;
    }

    return Number.isFinite(Number(value));
}

function isPositiveQuantity(value) {
    return isFiniteNumber(value)
        && Number.isSafeInteger(Number(value))
        && Number(value) > 0;
}

function isMoneyAmount(value) {
    const text = typeof value === 'number' ? String(value) : value;
    return typeof text === 'string'
        && /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(text);
}

function isValidDate(value) {
    if (typeof value !== 'string') {
        return false;
    }

    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnly) {
        const [, year, month, day] = dateOnly;
        return isValidCalendarDate(Number(year), Number(month), Number(day));
    }

    const dateTime = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/
        .exec(value);
    if (!dateTime) {
        return false;
    }

    const [, year, month, day, hour, minute, second] = dateTime;
    return isValidCalendarDate(Number(year), Number(month), Number(day))
        && Number(hour) <= 23
        && Number(minute) <= 59
        && Number(second) <= 59
        && Number.isFinite(Date.parse(value));
}

function isValidCalendarDate(year, month, day) {
    if (month < 1 || month > 12 || day < 1) {
        return false;
    }

    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysByMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return day <= daysByMonth[month - 1];
}

function parsePagination(query = {}, maxLimit = 100) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    const errors = [];

    if (!Number.isSafeInteger(page) || page < 1) {
        errors.push({ field: 'page', message: 'Debe ser un entero positivo.' });
    }
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > maxLimit) {
        errors.push({
            field: 'limit',
            message: `Debe ser un entero entre 1 y ${maxLimit}.`,
        });
    }

    return errors.length > 0
        ? { valid: false, errors }
        : { valid: true, page, limit };
}

function isValidSearchTerm(value, maxLength = 100) {
    return typeof value === 'string'
        && value.length <= maxLength
        && !/[\u0000-\u001f\u007f]/.test(value);
}

module.exports = {
    isPositiveInteger,
    isRequiredString,
    isOptionalString,
    isFiniteNumber,
    isPositiveQuantity,
    isMoneyAmount,
    isValidDate,
    parsePagination,
    isValidSearchTerm,
};

function errorHandler(error, req, res, next) {
    if (res.headersSent) {
        return next(error);
    }

    const statusCode = Number.isInteger(error.statusCode)
        ? error.statusCode
        : (Number.isInteger(error.status) ? error.status : 500);
    const status = statusCode >= 100 && statusCode <= 599 ? statusCode : 500;

    if (status >= 500 && process.env.NODE_ENV === 'development') {
        console.error(error);
    }

    return res.status(status).json({
        success: false,
        message: status >= 500 ? 'Error interno del servidor.' : error.message,
        errors: Array.isArray(error.errors) ? error.errors : [],
    });
}

module.exports = errorHandler;

function validateIdParam(paramName = 'id') {
    return (req, res, next) => {
        const value = req.params[paramName];
        const id = Number(value);

        if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: `El parámetro ${paramName} debe ser un identificador válido.`,
            });
        }

        req.params[paramName] = String(id);
        return next();
    };
}

module.exports = { validateIdParam };

const path = require('node:path');
const fs = require('node:fs');
const multer = require('multer');

const maxFileSize = Number(process.env.MAX_FILE_SIZE);
const uploadLimit = Number.isInteger(maxFileSize) && maxFileSize > 0
    ? maxFileSize
    : 5 * 1024 * 1024;

const allowedMimeTypes = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
]);

function getUploadDirectory(folder) {
    const root = path.resolve(__dirname, '../../uploads');
    const target = path.resolve(root, folder);

    if (target !== root && !target.startsWith(`${root}${path.sep}`)) {
        throw new Error('Directorio de carga no permitido.');
    }

    fs.mkdirSync(target, { recursive: true });
    return target;
}

const storage = multer.diskStorage({
    destination(req, file, callback) {
        try {
            const folder = file.fieldname === 'evidencia' ? 'evidencias' : 'productos';
            callback(null, getUploadDirectory(folder));
        } catch (error) {
            callback(error);
        }
    },
    filename(req, file, callback) {
        const extension = path.extname(file.originalname).toLowerCase();
        const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2)}${extension}`;
        callback(null, uniqueName);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: uploadLimit },
    fileFilter(req, file, callback) {
        if (!allowedMimeTypes.has(file.mimetype)) {
            const error = new Error('Tipo de archivo no permitido.');
            error.statusCode = 400;
            return callback(error);
        }
        return callback(null, true);
    },
});

module.exports = upload;

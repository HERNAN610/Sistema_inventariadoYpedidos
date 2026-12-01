const assert = require('node:assert/strict');
const test = require('node:test');

const app = require('../src/app');

test('GET /api/health returns a controlled health response', async () => {
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const address = server.address();
        const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
        const body = await response.json();

        assert.ok([200, 503].includes(response.status));
        assert.ok(['ok', 'degraded'].includes(body.status));
        assert.ok(['connected', 'disconnected'].includes(body.database));
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});

test('GET unknown API route returns 404', async () => {
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const address = server.address();
        const response = await fetch(`http://127.0.0.1:${address.port}/api/ruta-inexistente`);

        assert.equal(response.status, 404);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});

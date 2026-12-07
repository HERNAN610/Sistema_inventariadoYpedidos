const assert = require('node:assert/strict');
const test = require('node:test');

const app = require('../src/app');
const healthModel = require('../src/models/health.model');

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

test('CORS allows the local frontend origin on port 5501 for login preflight', async () => {
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const address = server.address();
        const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
            method: 'OPTIONS',
            headers: {
                Origin: 'http://127.0.0.1:5501',
                'Access-Control-Request-Method': 'POST',
                'Access-Control-Request-Headers': 'content-type',
            },
        });

        assert.equal(response.status, 204);
        assert.equal(
            response.headers.get('access-control-allow-origin'),
            'http://127.0.0.1:5501',
        );
        assert.match(response.headers.get('access-control-allow-methods'), /POST/);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});

test('CORS continues to reject origins outside the configured allowlist', async () => {
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const address = server.address();
        const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
            method: 'OPTIONS',
            headers: {
                Origin: 'https://unauthorized.example',
                'Access-Control-Request-Method': 'POST',
                'Access-Control-Request-Headers': 'content-type',
            },
        });
        const body = await response.json();

        assert.equal(response.status, 403);
        assert.equal(body.message, 'Origen no permitido por CORS.');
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

test('GET /api/health returns 503 and a uniform error-free shape when MySQL fails', async () => {
    const originalCheck = healthModel.checkDatabaseConnection;
    healthModel.checkDatabaseConnection = async () => {
        throw new Error('mysql credentials or server unavailable');
    };
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const address = server.address();
        const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
        const body = await response.json();

        assert.equal(response.status, 503);
        assert.equal(body.success, false);
        assert.equal(body.status, 'degraded');
        assert.equal(body.database, 'disconnected');
        assert.equal(body.message, 'API disponible, pero MySQL no está disponible.');
        assert.equal(JSON.stringify(body).includes('credentials'), false);
    } finally {
        healthModel.checkDatabaseConnection = originalCheck;
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});

test('unknown route uses the uniform error format', async () => {
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const address = server.address();
        const response = await fetch(`http://127.0.0.1:${address.port}/no-existe`);
        const body = await response.json();

        assert.equal(response.status, 404);
        assert.equal(body.success, false);
        assert.equal(typeof body.message, 'string');
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});

test('rate limit uses the uniform JSON error format with HTTP 429', async () => {
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const address = server.address();
        let response;

        for (let request = 0; request < 101; request += 1) {
            response = await fetch(`http://127.0.0.1:${address.port}/ruta-prueba`);
        }

        const body = await response.json();
        assert.equal(response.status, 429);
        assert.equal(body.success, false);
        assert.equal(typeof body.message, 'string');
        assert.deepEqual(body.errors, []);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});

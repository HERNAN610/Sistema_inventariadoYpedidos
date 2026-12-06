const assert = require('node:assert/strict');

const TEST_DATABASE = 'wms_product_test';
const TEST_USER = 'wms_product_test_user';
const TEST_ACCOUNT = `${TEST_USER}@localhost`;

function assertTestDatabaseConfig(env = process.env) {
    assert.equal(
        env.DB_NAME,
        TEST_DATABASE,
        `MySQL integration tests require DB_NAME=${TEST_DATABASE}.`,
    );
    assert.equal(
        env.DB_USER,
        TEST_USER,
        `MySQL integration tests require the dedicated ${TEST_USER} account.`,
    );
    assert.ok(
        ['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST),
        'MySQL integration tests are restricted to a local DB_HOST.',
    );
    assert.ok(env.DB_PASSWORD, 'DB_PASSWORD for the test account is required.');

    const port = Number(env.DB_PORT);
    assert.ok(Number.isInteger(port) && port > 0, 'DB_PORT must be a valid port.');
}

async function assertTestDatabaseConnection(pool) {
    assertTestDatabaseConfig();

    const [rows] = await pool.query(
        'SELECT DATABASE() AS selectedDatabase, CURRENT_USER() AS authenticatedAccount',
    );
    assert.equal(
        rows[0].selectedDatabase,
        TEST_DATABASE,
        `Connected database must be exactly ${TEST_DATABASE}.`,
    );
    assert.equal(
        String(rows[0].authenticatedAccount),
        TEST_ACCOUNT,
        `Connected account must be exactly ${TEST_ACCOUNT}.`,
    );

    const [grantRows] = await pool.query('SHOW GRANTS');
    const grants = grantRows.map((row) => (
        String(Object.values(row)[0]).replace(/`/g, '').replace(/\s+/g, ' ').trim()
    ));
    const globalGrants = grants.filter((grant) => grant.includes(' ON *.*'));
    assert.ok(
        globalGrants.every((grant) => /^GRANT USAGE ON \*\.\*/i.test(grant)),
        'Test account must not have global privileges.',
    );

    const schemaGrants = grants.filter((grant) => (
        grant.includes(` ON ${TEST_DATABASE}.*`)
    ));
    assert.equal(schemaGrants.length, 1, 'Expected one grant scoped to the test schema.');
    const privilegeMatch = /^GRANT (.+) ON wms_product_test\.\* TO \S+$/i
        .exec(schemaGrants[0]);
    assert.ok(privilegeMatch, 'Test account schema grant is not recognized.');
    assert.deepEqual(
        privilegeMatch[1].split(',').map((privilege) => privilege.trim().toUpperCase()).sort(),
        ['DELETE', 'INSERT', 'SELECT', 'UPDATE'],
        'Test account must have only the DML privileges required by the integration suite.',
    );
    assert.equal(
        grants.length,
        globalGrants.length + schemaGrants.length,
        'Unexpected test-account grants were found.',
    );
}

module.exports = {
    assertTestDatabaseConfig,
    assertTestDatabaseConnection,
};

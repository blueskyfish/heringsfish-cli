'use strict';

const assert = require('assert');

const fakeProject = require('./support/fake-project');

fakeProject.describe('Sensitive values', function () {
  var project;

  beforeEach(function () {
    project = fakeProject.create();
  });

  afterEach(function () {
    project.remove();
  });

  it('does not show the JDBC password, but passes it to asadmin', function () {
    project.config.domain.jdbc.testDB.properties = {
      user: 'demo-user',
      password: 'top-secret',
      url: 'jdbc:mysql://demo-user:url-secret@localhost/test?user=x&password=query-secret&useSSL=true'
    };
    const result = project.run(['jdbc', 'create', '-n', 'testDB', '-v']);
    assert.strictEqual(result.status, 0, result.stdout);
    assert.doesNotMatch(result.stdout + result.stderr, /-secret/);
    assert.match(result.stdout, /user=demo-user:password=\*{3}:url=.*localhost.*useSSL=true/);
    assert.match(project.commandLines()[0], /password=top-secret:url=.*url-secret.*query-secret/);
  });

  it('shows only the names of the inherited environment variables', function () {
    project.env.HF_TEST_VALUE = 'inherited-secret';
    const result = project.run(['start', '-v']);
    assert.strictEqual(result.status, 0, result.stdout);
    assert.match(result.stdout, / -> HF_TEST_VALUE\n/);
    assert.doesNotMatch(result.stdout, /inherited-secret/);
  });

  it('masks sensitive environment variables from the configuration', function () {
    project.config.env = { DB_PASSWORD: 'a-secret', API_TOKEN: 'b-secret', apiKey: 'c-secret', STAGE: 'dev' };
    const result = project.run(['start']);
    assert.strictEqual(result.status, 0, result.stdout);
    assert.doesNotMatch(result.stdout, /-secret/);
    assert.match(result.stdout, / -> DB_PASSWORD = \*{3}\n/);
    assert.match(result.stdout, / -> STAGE = dev\n/);
  });
});

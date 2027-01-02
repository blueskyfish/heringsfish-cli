'use strict';

const assert = require('assert');

const fakeProject = require('./support/fake-project');

fakeProject.describe('Exit codes', function () {
  var project;

  beforeEach(function () {
    project = fakeProject.create();
  });

  afterEach(function () {
    project.remove();
  });

  it('returns 0 and deploys after a successful build', function () {
    const result = project.run(['deploy', 'app']);
    assert.strictEqual(result.status, 0, result.stdout);
    assert.deepStrictEqual(project.calls(), ['mvn package', 'asadmin deploy']);
  });

  it('returns the exit code of a failed build', function () {
    assert.strictEqual(project.run(['build'], 'package').status, 3);
  });

  it('does not deploy after a failed build', function () {
    assert.strictEqual(project.run(['deploy', 'app'], 'package').status, 3);
    assert.strictEqual(project.run(['deploy'], 'package').status, 3);
    assert.deepStrictEqual(project.calls(), ['mvn package', 'mvn package']);
  });

  it('returns the exit code of a failed deployment', function () {
    assert.strictEqual(project.run(['deploy', '--nobuild'], 'deploy').status, 3);
  });

  it('returns 1 for an unknown action, a missing archive and an unknown help topic', function () {
    assert.strictEqual(project.run(['unknown']).status, 1);
    assert.strictEqual(project.run(['deploy', 'missing', '--nobuild']).status, 1);
    assert.strictEqual(project.run(['help', 'unknown']).status, 1);
  });

  it('still starts the domain on restart when the stop has failed', function () {
    assert.strictEqual(project.run(['restart'], 'stop-domain').status, 3);
    assert.deepStrictEqual(project.calls(), ['asadmin stop-domain', 'asadmin start-domain']);
  });

  it('does not create the JDBC resource without its connection pool', function () {
    assert.strictEqual(project.run(['jdbc', 'create', '-n', 'testDB'], 'create-jdbc-connection-pool').status, 3);
    assert.deepStrictEqual(project.calls(), ['asadmin create-jdbc-connection-pool']);
  });

  it('still deletes the JDBC connection pool when the resource could not be deleted', function () {
    assert.strictEqual(project.run(['jdbc', 'delete', '-n', 'testDB'], 'delete-jdbc-resource').status, 3);
    assert.deepStrictEqual(project.calls(), ['asadmin delete-jdbc-resource', 'asadmin delete-jdbc-connection-pool']);
  });
});

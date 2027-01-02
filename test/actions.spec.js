'use strict';

const assert = require('assert');

const fakeProject = require('./support/fake-project');

fakeProject.describe('Actions', function () {
  var project;

  beforeEach(function () {
    project = fakeProject.create();
  });

  afterEach(function () {
    project.remove();
  });

  [['jdbc', 'list'], ['jdbc']].forEach(function (args) {
    it('lists the JDBC connection pools and resources with "hf ' + args.join(' ') + '"', function () {
      const result = project.run(args);
      assert.strictEqual(result.status, 0, result.stdout);
      assert.deepStrictEqual(project.calls(), ['asadmin list-jdbc-connection-pools', 'asadmin list-jdbc-resources']);
      assert.doesNotMatch(result.stdout, /Deprecated/);
    });
  });

  it('runs the maven goal "test"', function () {
    const result = project.run(['test', '-c', '-p', 'integration']);
    assert.strictEqual(result.status, 0, result.stdout);
    assert.deepStrictEqual(project.commandLines(), ['mvn -f pom.xml clean test -P integration']);
  });

  it('returns the exit code of failed tests', function () {
    assert.strictEqual(project.run(['test'], 'test').status, 3);
  });
});

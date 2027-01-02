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

  it('builds without the optional setting "maven.setting"', function () {
    delete project.config.maven.setting;
    const result = project.run(['build']);
    assert.strictEqual(result.status, 0, result.stdout);
    assert.deepStrictEqual(project.commandLines(), ['mvn -f pom.xml package']);
  });

  it('passes the settings file to maven', function () {
    project.config.maven.setting = 'setting.xml';
    assert.strictEqual(project.run(['build']).status, 0);
    assert.deepStrictEqual(project.commandLines(), ['mvn -f pom.xml -s setting.xml package']);
  });

  [
    ['maven', 'home', 'build'],
    ['server', 'home', 'start'],
    ['command', 'asadmin', 'start'],
    ['domain', 'home', 'start'],
    ['domain', 'name', 'start']
  ].forEach(function (item) {
    const setting = item[0] + '.' + item[1];

    it('reports the missing setting "' + setting + '"', function () {
      [undefined, '-'].forEach(function (value) {
        project.config[item[0]][item[1]] = value;
        const result = project.run([item[2]]);
        assert.strictEqual(result.status, 1, result.stdout);
        assert.ok(result.stdout.includes('The setting \\"' + setting + '\\" is required'), result.stdout);
      });
      assert.deepStrictEqual(project.calls(), []);
    });
  });

  it('reports all missing settings at once', function () {
    delete project.config.server;
    delete project.config.domain;
    const result = project.run(['start']);
    assert.strictEqual(result.status, 1);
    ['server.home', 'domain.home', 'domain.name'].forEach(function (setting) {
      assert.ok(result.stdout.includes(setting), result.stdout);
    });
  });
});

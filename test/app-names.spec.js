'use strict';

const assert = require('assert');

const fakeProject = require('./support/fake-project');

fakeProject.describe('Application names', function () {
  var project;

  beforeEach(function () {
    project = fakeProject.create();
  });

  afterEach(function () {
    project.remove();
  });

  beforeEach(function () {
    project.config.domain.deploy = { app1: '{project.home}/app.war', app2: '{project.home}/app.war' };
  });

  // returns the application names in the executed commands
  function names(pattern) {
    return project.commandLines().map(function (line) {
      return pattern.exec(line)[1];
    }).sort();
  }

  it('deploys a single application with a digit in its name', function () {
    const result = project.run(['deploy', 'app2', '--nobuild']);
    assert.strictEqual(result.status, 0, result.stdout);
    assert.deepStrictEqual(names(/--name=(\S+)/), ['app2']);
  });

  it('deploys all applications with their own names', function () {
    assert.strictEqual(project.run(['deploy', '--nobuild']).status, 0);
    assert.deepStrictEqual(names(/--name=(\S+)/), ['app1', 'app2']);
  });

  it('undeploys an application with a digit in its name', function () {
    assert.strictEqual(project.run(['undeploy', 'app2']).status, 0);
    assert.deepStrictEqual(names(/ (\S+)$/), ['app2']);
  });
});

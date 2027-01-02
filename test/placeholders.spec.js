'use strict';

const assert = require('assert');

const fakeProject = require('./support/fake-project');

fakeProject.describe('Placeholders', function () {
  var project;

  beforeEach(function () {
    project = fakeProject.create();
  });

  afterEach(function () {
    project.remove();
  });

  // returns the value of the environment variable "RESULT" after the placeholders are replaced
  function replace(value) {
    project.config.env = { RESULT: value };
    const result = project.run(['start']);
    assert.strictEqual(result.status, 0, result.stdout);
    return / -> RESULT = (.*)/.exec(result.stdout)[1];
  }

  it('replaces several placeholders in one value', function () {
    project.config.version = '1.2.3';
    assert.strictEqual(replace('{name}-{version}.war'), 'demo-1.2.3.war');
    assert.strictEqual(replace('{project.name}/{project.version}/{name}'), 'demo/1.2.3/demo');
  });

  it('replaces the domain name', function () {
    assert.strictEqual(replace('{domain.name}'), 'demo');
  });

  it('replaces placeholders which contain other placeholders', function () {
    project.config.domain.home = '{user.home}/{name}';
    project.env.HOME = '/home/test';
    assert.strictEqual(replace('{domain.home}/{domain.name}'), '/home/test/demo/demo');
  });

  it('keeps unknown placeholders', function () {
    assert.strictEqual(replace('{unknown}-{name}-{}'), '{unknown}-demo-{}');
  });
});

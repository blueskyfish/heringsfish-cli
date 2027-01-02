'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const fakeProject = require('./support/fake-project');

fakeProject.describe('Action "init"', function () {
  var project;
  var filename;

  beforeEach(function () {
    project = fakeProject.create();
    project.config = null;
    project.env.PATH = path.join(project.cwd, 'bin') + path.delimiter + process.env.PATH;
    filename = path.join(project.cwd, 'server-config.json');
  });

  afterEach(function () {
    project.remove();
  });

  function readConfig() {
    return JSON.parse(fs.readFileSync(filename, 'utf8'));
  }

  it('creates a configuration which works without editing', function () {
    const result = project.run(['init']);
    assert.strictEqual(result.status, 0, result.stdout);

    const config = readConfig();
    const name = path.basename(project.cwd).toLowerCase();
    assert.strictEqual(config.name, name);
    assert.strictEqual(config.domain.name, name);
    assert.strictEqual(config.maven.home, project.cwd);
    assert.strictEqual(config.server.home, project.cwd);

    [['build'], ['create'], ['start'], ['jdbc', 'create', '-n', 'JDBC-Name']].forEach(function (args) {
      const actionResult = project.run(args);
      assert.strictEqual(actionResult.status, 0, actionResult.stdout);
    });
    const lines = project.commandLines();
    assert.match(lines[0], /^mvn -f \S+\/pom\.xml package$/);
    assert.match(lines[1], /^asadmin create-domain --portbase 30000 /);
    assert.match(lines[2], /^asadmin start-domain /);
    assert.doesNotMatch(lines[3], / -- /);
  });

  it('keeps an existing configuration', function () {
    fs.writeFileSync(filename, '{"name":"existing"}');
    const result = project.run(['init']);
    assert.strictEqual(result.status, 1);
    assert.match(result.stdout, /--force/);
    assert.deepStrictEqual(readConfig(), { name: 'existing' });
  });

  ['-f', '--force'].forEach(function (option) {
    it('overrides an existing configuration with ' + option, function () {
      fs.writeFileSync(filename, '{"name":"existing"}');
      assert.strictEqual(project.run(['init', option]).status, 0);
      assert.strictEqual(readConfig().maven.home, project.cwd);
    });
  });

  it('names the settings to edit when mvn and asadmin are not in the PATH', function () {
    const bin = path.join(project.cwd, 'empty');
    fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, 'which'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    project.env.PATH = bin;
    const result = project.run(['init']);
    assert.strictEqual(result.status, 0, result.stdout);
    assert.match(result.stdout, /"mvn".*"maven\.home"/);
    assert.match(result.stdout, /"asadmin".*"server\.home"/);
    assert.strictEqual(readConfig().maven.home, '-');
    assert.strictEqual(readConfig().server.home, '-');
  });

  it('shows the configuration with --list', function () {
    const result = project.run(['init', '--list']);
    assert.match(result.stdout, /"base": 30000/);
  });

  it('reports when the file could not be written', function () {
    // a link into a missing directory
    fs.symlinkSync(path.join(project.cwd, 'missing', 'file.json'), filename);
    const result = project.run(['init']);
    assert.strictEqual(result.status, 1, result.stdout);
    assert.match(result.stdout, /Could not write/);
  });
});

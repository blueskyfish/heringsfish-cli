'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const spawnSync = require('child_process').spawnSync;

const cli = path.join(__dirname, '..', 'index.js');

// Uses fake "mvn" and "asadmin" shell scripts, which write their calls into "calls.log". The fake ends with exit
// code 3 when its arguments contain the text from the environment variable "FAIL_ON".
const FAKE = [
  '#!/bin/sh',
  'echo "$(basename "$0") $*" >> calls.log',
  'if [ -n "$FAIL_ON" ]; then case "$*" in *"$FAIL_ON"*) exit 3;; esac; fi',
  'exit 0',
  ''
].join('\n');

(process.platform === 'win32' ? describe.skip : describe)('Exit codes', function () {
  var cwd;

  beforeEach(function () {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-'));
    fs.mkdirSync(path.join(cwd, 'bin'));
    fs.writeFileSync(path.join(cwd, 'bin', 'mvn'), FAKE, { mode: 0o755 });
    fs.writeFileSync(path.join(cwd, 'bin', 'asadmin'), FAKE, { mode: 0o755 });
    fs.writeFileSync(path.join(cwd, 'app.war'), '');
    fs.writeFileSync(path.join(cwd, 'server-config.json'), JSON.stringify({
      name: 'demo',
      server: { home: '{project.home}' },
      maven: { home: '{project.home}', project: 'pom.xml', setting: '-' },
      domain: {
        name: 'demo',
        home: '{project.home}/domains',
        deploy: { app: '{project.home}/app.war' },
        jdbc: { testDB: { restype: 'javax.sql.DataSource' } }
      },
      command: { asadmin: '{server.home}/bin/asadmin' }
    }));
  });

  afterEach(function () {
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  function run(args, failOn) {
    const result = spawnSync(process.execPath, [cli].concat(args), {
      cwd: cwd,
      encoding: 'utf8',
      env: Object.assign({}, process.env, { FAIL_ON: failOn || '' })
    });
    assert.ifError(result.error);
    return result;
  }

  // returns the executed commands, e.g. ['mvn package', 'asadmin deploy']
  function calls() {
    const filename = path.join(cwd, 'calls.log');
    if (!fs.existsSync(filename)) {
      return [];
    }
    return fs.readFileSync(filename, 'utf8').trim().split('\n').map(function (line) {
      const goal = /(package|start-domain|stop-domain|(?:create|delete)-jdbc-[a-z-]+|undeploy|deploy)/.exec(line);
      return line.split(' ')[0] + ' ' + (goal ? goal[1] : '?');
    });
  }

  it('returns 0 and deploys after a successful build', function () {
    const result = run(['deploy', 'app']);
    assert.strictEqual(result.status, 0, result.stdout);
    assert.deepStrictEqual(calls(), ['mvn package', 'asadmin deploy']);
  });

  it('returns the exit code of a failed build', function () {
    assert.strictEqual(run(['build'], 'package').status, 3);
  });

  it('does not deploy after a failed build', function () {
    assert.strictEqual(run(['deploy', 'app'], 'package').status, 3);
    assert.strictEqual(run(['deploy'], 'package').status, 3);
    assert.deepStrictEqual(calls(), ['mvn package', 'mvn package']);
  });

  it('returns the exit code of a failed deployment', function () {
    assert.strictEqual(run(['deploy', '--nobuild'], 'deploy').status, 3);
  });

  it('returns 1 for an unknown action, a missing archive and an unknown help topic', function () {
    assert.strictEqual(run(['unknown']).status, 1);
    assert.strictEqual(run(['deploy', 'missing', '--nobuild']).status, 1);
    assert.strictEqual(run(['help', 'unknown']).status, 1);
  });

  it('still starts the domain on restart when the stop has failed', function () {
    assert.strictEqual(run(['restart'], 'stop-domain').status, 3);
    assert.deepStrictEqual(calls(), ['asadmin stop-domain', 'asadmin start-domain']);
  });

  it('does not create the JDBC resource without its connection pool', function () {
    assert.strictEqual(run(['jdbc', 'create', '-n', 'testDB'], 'create-jdbc-connection-pool').status, 3);
    assert.deepStrictEqual(calls(), ['asadmin create-jdbc-connection-pool']);
  });

  it('still deletes the JDBC connection pool when the resource could not be deleted', function () {
    assert.strictEqual(run(['jdbc', 'delete', '-n', 'testDB'], 'delete-jdbc-resource').status, 3);
    assert.deepStrictEqual(calls(), ['asadmin delete-jdbc-resource', 'asadmin delete-jdbc-connection-pool']);
  });
});

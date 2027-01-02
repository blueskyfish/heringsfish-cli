'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const spawnSync = require('child_process').spawnSync;

const cli = path.join(__dirname, '..', '..', 'index.js');

// Fake "mvn" and "asadmin" shell scripts, which write their calls into "calls.log". A fake ends with exit code 3
// when its arguments contain the text from the environment variable "FAIL_ON".
const FAKE = [
  '#!/bin/sh',
  'echo "$(basename "$0") $*" >> calls.log',
  'if [ -n "$FAIL_ON" ]; then case "$*" in *"$FAIL_ON"*) exit 3;; esac; fi',
  'exit 0',
  ''
].join('\n');

// The fakes are shell scripts and do not run on Windows.
module.exports.describe = process.platform === 'win32' ? describe.skip : describe;

/**
 * Creates a temporary project with a complete "server-config.json".
 */
module.exports.create = function () {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-'));
  const project = {
    cwd: cwd,

    config: {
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
    },

    // additional environment variables for "hf"
    env: {},

    // runs "hf" with the current state of "project.config", or without changing the file if it is null
    run: function (args, failOn) {
      if (project.config) {
        fs.writeFileSync(path.join(cwd, 'server-config.json'), JSON.stringify(project.config));
      }
      const result = spawnSync(process.execPath, [cli].concat(args), {
        cwd: cwd,
        encoding: 'utf8',
        env: Object.assign({}, process.env, project.env, { FAIL_ON: failOn || '' })
      });
      assert.ifError(result.error);
      return result;
    },

    // returns the complete command lines of the executed commands
    commandLines: function () {
      const filename = path.join(cwd, 'calls.log');
      return fs.existsSync(filename) ? fs.readFileSync(filename, 'utf8').trim().split('\n') : [];
    },

    // returns the executed commands, e.g. ['mvn package', 'asadmin deploy']
    calls: function () {
      return project.commandLines().map(function (line) {
        const goal = / (package|test|start-domain|stop-domain|(?:create|delete|list)-jdbc-[a-z-]+|undeploy|deploy)( |$)/
          .exec(line);
        return line.split(' ')[0] + ' ' + (goal ? goal[1] : '?');
      });
    },

    remove: function () {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  };

  fs.mkdirSync(path.join(cwd, 'bin'));
  fs.writeFileSync(path.join(cwd, 'bin', 'mvn'), FAKE, { mode: 0o755 });
  fs.writeFileSync(path.join(cwd, 'bin', 'asadmin'), FAKE, { mode: 0o755 });
  fs.writeFileSync(path.join(cwd, 'app.war'), '');
  return project;
};

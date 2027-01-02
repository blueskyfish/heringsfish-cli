'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const spawnSync = require('child_process').spawnSync;

const cli = path.join(__dirname, '..', 'index.js');

describe('CLI configuration', function () {
  var cwd;

  beforeEach(function () {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-'));
  });

  afterEach(function () {
    const filename = path.join(cwd, 'server-config.json');
    if (fs.existsSync(filename)) {
      fs.unlinkSync(filename);
    }
    fs.rmdirSync(cwd);
  });

  function run(args) {
    const result = spawnSync(process.execPath, [cli].concat(args), {
      cwd: cwd,
      encoding: 'utf8'
    });
    assert.ifError(result.error);
    return result;
  }

  it('shows the default help outside a project', function () {
    const result = run([]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.match(result.stdout, /General help/);
    assert.deepStrictEqual(fs.readdirSync(cwd), []);
  });

  it('shows action help without a configuration file', function () {
    const result = run(['help', 'build']);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.match(result.stdout, /Display help for "build"/);
  });

  it('describes every action in the help', function () {
    const general = run(['help']).stdout;
    fs.readdirSync(path.join(__dirname, '..', 'lib', 'actions')).forEach(function (filename) {
      const match = /^action-(.+)-provider\.js$/.exec(filename);
      if (match) {
        const action = match[1];
        assert.match(general, new RegExp('\\]\\s+' + action + '\\s{2,}\\S'), action);
        assert.ok(fs.existsSync(path.join(__dirname, '..', 'templates', 'man.' + action + '.txt')), action);
      }
    });
  });

  it('reports missing configuration for project actions without a stack trace', function () {
    const result = run(['build']);
    assert.strictEqual(result.status, 1);
    assert.match(result.stderr, /server-config\.json/);
    assert.doesNotMatch(result.stderr, /ENOENT|\n\s+at /);
  });

  it('still reads an existing project configuration', function () {
    fs.writeFileSync(path.join(cwd, 'server-config.json'), '{"name":"example-project"}');
    const result = run(['help']);
    assert.strictEqual(result.status, 0, result.stderr);
    assert.match(result.stdout, /Project: example-project/);
  });
});

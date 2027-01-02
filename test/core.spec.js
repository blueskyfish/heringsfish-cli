'use strict';

require('app-module-path').addPath(__dirname + '/..');

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const moment = require('moment');

const ioThen = require('lib/core/io-then');
const logger = require('lib/logger');

describe('Core', function () {
  it('shows hours and minutes in the log', function () {
    const lines = [];
    const log = console.log;
    const now = moment.now;
    console.log = function (line) { lines.push(line); };
    moment.now = function () { return new Date(2027, 0, 2, 13, 45, 6, 7).getTime(); };
    try {
      logger.warn('message');
    } finally {
      console.log = log;
      moment.now = now;
    }
    assert.match(lines[0], /\[13:45:06\.007]/);
  });

  it('writes text and objects into a file', async function () {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-'));
    const filename = path.join(dir, 'test.json');
    try {
      assert.strictEqual(await ioThen.writeFile(filename, 'text'), true);
      assert.strictEqual(fs.readFileSync(filename, 'utf8'), 'text');
      assert.strictEqual(await ioThen.writeFile(filename, { a: 1 }), true);
      assert.deepStrictEqual(await ioThen.readJson(filename), { a: 1 });
      ioThen.writeJsonSync(filename, { b: 2 });
      assert.deepStrictEqual(ioThen.readJsonSync(filename), { b: 2 });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

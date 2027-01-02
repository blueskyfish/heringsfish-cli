/*
 * heringsfish-cli - https://github.com/blueskyfish/heringsfish-cli.git
 *
 * The MIT License (MIT)
 * Copyright (c) 2017 BlueSkyFish
 */

'use strict';

const composed = require('lib/actions/composed');

/**
 * @type {ActionInfo}
 */
const mInfo = {
  action: 'restart',
  description: 'Stops and Starts the Glassfish / Payara domain'
};

/**
 * @type {ActionProvider}
 */
module.exports = {
  run: function () {
    return run_();
  },

  info: function () {
    return mInfo;
  }
};

function run_() {
  return composed.stopServer(mInfo).catch(function (reason) {
    // start the domain even if the stop command has failed, but keep its exit code for the result
    if (!reason.exitCode) {
      throw reason;
    }
    return reason;
  }).then(function (stopResult) {
    return composed.startServer(mInfo).then(function (startResult) {
      var startExitCode = startResult.exitCode || 0;
      var stopExitCode = stopResult.exitCode || 0;
      return {
        duration: stopResult.duration + startResult.duration,
        exitCode: stopExitCode === 0 && startExitCode === 0 ? 0 : Math.max(stopExitCode, startExitCode)
      };
    })
  })
}

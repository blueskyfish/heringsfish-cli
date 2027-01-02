/*
 * heringsfish-cli - https://github.com/blueskyfish/heringsfish-cli.git
 *
 * The MIT License (MIT)
 * Copyright (c) 2017 BlueSkyFish
 *
 * Purpose:
 * Creates the configuration file "server-config.json" in the project directory
 */

'use strict';

const path = require('path');

const _ = require('lodash');
const Q = require('q');

const config    = require('lib/config');
const defines   = require('lib/defines');
const logger    = require('lib/logger');
const runner    = require('lib/runner');

const builder   = require('lib/core/builder');
const ioThen    = require('lib/core/io-then');
const json      = require('lib/core/json');
const loader    = require('lib/core/loader');

/**
 * @type {ActionInfo}
 */
const mInfo = {
  action: 'init',
  description: 'Initialized the configuration'
};

const TEMPLATE_FILENAME = path.join(defines.HF_APP_HOME, 'templates', 'server-config.json');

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
  logger.info('Execute "%s" (%s)', mInfo.action, mInfo.description);

  const startTime = Date.now();
  const configFilename = loader.getConfigFilename();

  return ioThen.exists(configFilename)
    .then(function (fileExists) {
      if (fileExists && !config.isSetting('f', 'force')) {
        return Q.reject(builder.createError(null,
          'Cancel: configuration file is already existing! ' +
          'Call with -f or --force to override existing configuration file.'));
      }
      return ioThen.readJson(TEMPLATE_FILENAME);
    })
    .then(function (configBean) {
      const projectName = _calculateProjectName();
      _.set(configBean, 'name', projectName);
      _.set(configBean, 'domain.name', projectName);
      return _findMavenAndAsAdmin(configBean);
    })
    .then(function (configBean) {
      return _saveConfigSettings(configFilename, configBean, startTime);
    });
}

function _calculateProjectName() {
  const name = path.basename(defines.PROJECT_HOME)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '')
    .toLowerCase();
  return name || 'hf-project';
}

/**
 * Try to find the home directories of Maven and the application server.
 *
 * @return {promise} the resolve parameter is the config JSON object.
 * @private
 */
function _findMavenAndAsAdmin(configBean) {
  return Q.all([
    _findHome(configBean, 'mvn', 'maven.home'),
    _findHome(configBean, 'asadmin', 'server.home')
  ]).then(function () {
    return configBean;
  });
}

function _findHome(configBean, cmd, setting) {
  return runner.findCommand(cmd).then(function (result) {
    if (result[cmd]) {
      // e.g. /opt/maven/bin/mvn -> /opt/maven
      _.set(configBean, setting, path.dirname(path.dirname(result[cmd])));
    } else {
      logger.warn('Could not find "%s" in the PATH. Please edit the setting "%s".', cmd, setting);
    }
  });
}

/**
 * @return {promise} the resolve parameter is the SuccessMessage
 * @private
 */
function _saveConfigSettings(configFilename, configBean, startTime) {
  const content = json.stringify(configBean);

  return ioThen.writeFile(configFilename, content + '\n')
    .then(function (success) {
      if (!success) {
        return Q.reject(builder.createError(null, 'Could not write the file "%s"!', configFilename));
      }
      if (config.isSetting('l', 'list')) {
        _.forEach(content.split('\n'), function (line) {
          logger.info(line);
        });
      }
      const bean = {
        duration: (Date.now() - startTime)
      };
      return builder.createSuccess(bean, 'Created "%s" for the project "%s"',
        path.basename(configFilename), configBean.name);
    });
}

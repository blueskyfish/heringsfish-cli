/*
 * heringsfish-cli - https://github.com/blueskyfish/heringsfish-cli.git
 *
 * The MIT License (MIT)
 * Copyright (c) 2017 BlueSkyFish
 */

'use strict';

/**
 * @module hf/core/mask
 * @description
 * Hides sensitive values before they are written to the console.
 */

const MASK = '***';

const SENSITIVE = 'pass|pwd|secret|token|credential|(?:api|private|access)[-_.]?key';

const SENSITIVE_NAME = new RegExp(SENSITIVE, 'i');

// e.g. "?user=name&password=value"
const SENSITIVE_PARAMETER = new RegExp('([?&;][^=&;]*(?:' + SENSITIVE + ')[^=&;]*=)[^&;]*', 'gi');

// e.g. "jdbc:mysql://user:password@localhost"
const URL_PASSWORD = /(\/\/[^/:@\s]*:)[^/\s]+@/g;

/**
 * Returns the value for the output. The value is hidden completely if the name is sensitive. Otherwise only
 * passwords within an url are hidden.
 *
 * @param {string} name
 * @param {*} value
 * @return {*}
 */
module.exports.maskValue = function (name, value) {
  if (SENSITIVE_NAME.test(name)) {
    return MASK;
  }
  if (typeof value !== 'string') {
    return value;
  }
  return value.replace(URL_PASSWORD, '$1' + MASK + '@').replace(SENSITIVE_PARAMETER, '$1' + MASK);
};

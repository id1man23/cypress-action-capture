import {
  createDefaultActionCaptureConfig,
  mergeActionCaptureConfig,
  normalizeActionCaptureConfig,
  normalizeActionCaptureGlobalConfig,
} from './defaults.js';
import { actionCaptureState } from './state.js';
import { hasOwnProperty, isConfigObject } from './utils.js';

function getDefinitionRoot() {
  if (typeof globalThis !== 'undefined') {
    return globalThis;
  }

  if (typeof window !== 'undefined') {
    return window;
  }

  if (typeof self !== 'undefined') {
    return self;
  }

  if (typeof global !== 'undefined') {
    return global;
  }

  return undefined;
}

function getFullTestTitle(title) {
  return [...actionCaptureState.currentSuiteTitleStack, title].filter(Boolean).join(' ');
}

function readActionCaptureFromExpose() {
  if (typeof Cypress === 'undefined' || typeof Cypress.expose !== 'function') {
    return undefined;
  }

  try {
    return Cypress.expose('actionCapture');
  } catch {
    return undefined;
  }
}

function readActionCaptureFromEnv() {
  if (typeof Cypress === 'undefined' || typeof Cypress.env !== 'function') {
    return undefined;
  }

  try {
    return Cypress.env('actionCapture');
  } catch {
    return undefined;
  }
}

export function getGlobalActionCaptureConfig() {
  const rawConfig = readActionCaptureFromExpose() ?? readActionCaptureFromEnv();
  return normalizeActionCaptureGlobalConfig(rawConfig);
}

function getBaseDefinitionConfig() {
  return actionCaptureState.currentDefinitionConfig ?? getGlobalActionCaptureConfig();
}

function inheritDefinitionConfig(config = {}) {
  const baseConfig = getBaseDefinitionConfig();

  if (!hasOwnProperty(config, 'recordActions')) {
    return baseConfig;
  }

  return mergeActionCaptureConfig(baseConfig, config.recordActions);
}

function getRecordActionsConfigFromTestConfig(config) {
  if (!config || typeof config !== 'object') return undefined;

  if (hasOwnProperty(config, 'recordActions')) {
    return config.recordActions;
  }

  if (Array.isArray(config.testConfigList)) {
    for (let i = config.testConfigList.length - 1; i >= 0; i -= 1) {
      const nestedConfig = getRecordActionsConfigFromTestConfig(config.testConfigList[i]);
      if (nestedConfig !== undefined) {
        return nestedConfig;
      }
    }
  }

  if (config.overrides) {
    const nestedConfig = getRecordActionsConfigFromTestConfig(config.overrides);
    if (nestedConfig !== undefined) {
      return nestedConfig;
    }
  }

  if (config.unverifiedTestConfig) {
    const nestedConfig = getRecordActionsConfigFromTestConfig(config.unverifiedTestConfig);
    if (nestedConfig !== undefined) {
      return nestedConfig;
    }
  }

  if (config.appliedTestConfig) {
    const nestedConfig = getRecordActionsConfigFromTestConfig(config.appliedTestConfig);
    if (nestedConfig !== undefined) {
      return nestedConfig;
    }
  }

  return undefined;
}

export function resolveActionCaptureConfigForRunnable(runnable) {
  const globalConfig = getGlobalActionCaptureConfig();
  const fullTitle = runnable?.fullTitle?.();
  if (fullTitle && actionCaptureState.configByFullTitle.has(fullTitle)) {
    return actionCaptureState.configByFullTitle.get(fullTitle);
  }

  let currentRunnable = runnable;
  while (currentRunnable) {
    const rawConfig = getRecordActionsConfigFromTestConfig(currentRunnable._testConfig);
    const normalizedConfig = normalizeActionCaptureConfig(rawConfig);
    if (normalizedConfig !== undefined) {
      return mergeActionCaptureConfig(globalConfig, normalizedConfig);
    }

    currentRunnable = currentRunnable.parent;
  }

  return globalConfig || createDefaultActionCaptureConfig();
}

export function registerActionCaptureConfigInheritance() {
  if (actionCaptureState.configInheritanceInstalled) {
    return;
  }

  actionCaptureState.configInheritanceInstalled = true;

  const definitionRoot = getDefinitionRoot();
  const originalDescribe = definitionRoot?.describe;
  const originalIt = definitionRoot?.it;

  if (typeof originalDescribe !== 'function' || typeof originalIt !== 'function') {
    return;
  }

  const wrapDescribe = (originalFn) =>
    function wrappedDescribe(title, configOrFn, maybeFn) {
      const withConfig = isConfigObject(configOrFn);
      const describeConfig = withConfig ? configOrFn : {};
      const describeFn = withConfig ? maybeFn : configOrFn;

      if (typeof describeFn !== 'function') {
        return withConfig
          ? originalFn.call(this, title, configOrFn, maybeFn)
          : originalFn.call(this, title, configOrFn);
      }

      const inheritedConfig = inheritDefinitionConfig(describeConfig);
      const wrappedFn = function wrappedDescribeFn() {
        actionCaptureState.definitionConfigStack.push(actionCaptureState.currentDefinitionConfig);
        actionCaptureState.suiteTitleStackStack.push(actionCaptureState.currentSuiteTitleStack);
        actionCaptureState.currentDefinitionConfig = inheritedConfig;
        actionCaptureState.currentSuiteTitleStack = [...actionCaptureState.currentSuiteTitleStack, title];

        try {
          return describeFn.call(this);
        } finally {
          actionCaptureState.currentDefinitionConfig = actionCaptureState.definitionConfigStack.pop();
          actionCaptureState.currentSuiteTitleStack = actionCaptureState.suiteTitleStackStack.pop() || [];
        }
      };

      return withConfig ? originalFn.call(this, title, configOrFn, wrappedFn) : originalFn.call(this, title, wrappedFn);
    };

  const wrapIt = (originalFn) =>
    function wrappedIt(title, configOrFn, maybeFn) {
      const withConfig = isConfigObject(configOrFn);
      const testConfig = withConfig ? configOrFn : {};
      const testFn = withConfig ? maybeFn : configOrFn;

      if (typeof testFn !== 'function') {
        return withConfig
          ? originalFn.call(this, title, configOrFn, maybeFn)
          : originalFn.call(this, title, configOrFn);
      }

      const baseConfig = getBaseDefinitionConfig();
      const resolvedConfig = hasOwnProperty(testConfig, 'recordActions')
        ? mergeActionCaptureConfig(baseConfig, testConfig.recordActions)
        : baseConfig;

      if (!resolvedConfig) {
        return withConfig
          ? originalFn.call(this, title, configOrFn, maybeFn)
          : originalFn.call(this, title, configOrFn);
      }

      const fullTitle = getFullTestTitle(title);
      actionCaptureState.configByFullTitle.set(fullTitle, resolvedConfig);

      const mergedTestConfig = {
        ...testConfig,
        recordActions: resolvedConfig,
      };

      return originalFn.call(this, title, mergedTestConfig, testFn);
    };

  definitionRoot.describe = wrapDescribe(originalDescribe);
  definitionRoot.describe.only = wrapDescribe(originalDescribe.only);
  definitionRoot.describe.skip = wrapDescribe(originalDescribe.skip);

  definitionRoot.it = wrapIt(originalIt);
  definitionRoot.it.only = wrapIt(originalIt.only);
  definitionRoot.it.skip = wrapIt(originalIt.skip);
}

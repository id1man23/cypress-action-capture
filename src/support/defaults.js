export const DEFAULT_SELECTOR_STRATEGY_ORDER = ['testguid', 'data-cy', 'data-testid', 'name', 'text', 'css'];

export const DEFAULT_ACTION_CAPTURE_CONFIG = {
  enabled: false,
  clearLogOnStart: true,
  selectors: {
    strategyOrder: DEFAULT_SELECTOR_STRATEGY_ORDER,
  },
  requests: {
    mode: 'platform',
    includePatterns: ['/platform'],
    excludePatterns: [],
    methods: [],
  },
};

function normalizeActionCaptureConfigInternal(rawConfig, { enableObjectByDefault }) {
  if (rawConfig === undefined) {
    return undefined;
  }

  const defaults = createDefaultActionCaptureConfig();

  if (rawConfig === true) {
    return {
      ...defaults,
      enabled: true,
    };
  }

  if (rawConfig === false || rawConfig === null) {
    return defaults;
  }

  if (typeof rawConfig !== 'object') {
    return {
      ...defaults,
      enabled: Boolean(rawConfig),
    };
  }

  return {
    ...defaults,
    ...rawConfig,
    enabled: rawConfig.enabled ?? enableObjectByDefault,
    selectors: {
      ...defaults.selectors,
      ...rawConfig.selectors,
      strategyOrder: rawConfig.selectors?.strategyOrder
        ? [...rawConfig.selectors.strategyOrder]
        : [...defaults.selectors.strategyOrder],
    },
    requests: {
      ...defaults.requests,
      ...rawConfig.requests,
      includePatterns: rawConfig.requests?.includePatterns
        ? [...rawConfig.requests.includePatterns]
        : [...defaults.requests.includePatterns],
      excludePatterns: rawConfig.requests?.excludePatterns
        ? [...rawConfig.requests.excludePatterns]
        : [...defaults.requests.excludePatterns],
      methods: rawConfig.requests?.methods
        ? rawConfig.requests.methods.map((method) => String(method).toUpperCase())
        : [...defaults.requests.methods],
    },
  };
}

function cloneConfigValue(value) {
  if (Array.isArray(value)) {
    return value.map((item) => cloneConfigValue(item));
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, nestedValue]) => [key, cloneConfigValue(nestedValue)]));
  }

  return value;
}

export function createDefaultActionCaptureConfig() {
  return cloneConfigValue(DEFAULT_ACTION_CAPTURE_CONFIG);
}

export function normalizeActionCaptureConfig(rawConfig) {
  return normalizeActionCaptureConfigInternal(rawConfig, { enableObjectByDefault: true });
}

export function normalizeActionCaptureGlobalConfig(rawConfig) {
  return normalizeActionCaptureConfigInternal(rawConfig, { enableObjectByDefault: false });
}

export function mergeActionCaptureConfig(parentConfig, childConfig) {
  const normalizedParent = normalizeActionCaptureConfig(parentConfig);
  const normalizedChild = normalizeActionCaptureConfig(childConfig);

  if (!normalizedParent) {
    return normalizedChild;
  }

  if (!normalizedChild) {
    return normalizedParent;
  }

  return {
    ...normalizedParent,
    ...normalizedChild,
    selectors: {
      ...normalizedParent.selectors,
      ...normalizedChild.selectors,
      strategyOrder: normalizedChild.selectors?.strategyOrder?.length
        ? [...normalizedChild.selectors.strategyOrder]
        : [...normalizedParent.selectors.strategyOrder],
    },
    requests: {
      ...normalizedParent.requests,
      ...normalizedChild.requests,
      includePatterns: normalizedChild.requests?.includePatterns
        ? [...normalizedChild.requests.includePatterns]
        : [...normalizedParent.requests.includePatterns],
      excludePatterns: normalizedChild.requests?.excludePatterns
        ? [...normalizedChild.requests.excludePatterns]
        : [...normalizedParent.requests.excludePatterns],
      methods: normalizedChild.requests?.methods?.length
        ? [...normalizedChild.requests.methods]
        : [...normalizedParent.requests.methods],
    },
  };
}

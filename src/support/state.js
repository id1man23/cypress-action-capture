import { createDefaultActionCaptureConfig } from './defaults.js';

export const actionCaptureState = {
  enabled: false,
  actionsBuffer: [],
  currentConfig: createDefaultActionCaptureConfig(),
  supportRegistered: false,
  windowHooksRegistered: false,
  configInheritanceInstalled: false,
  currentDefinitionConfig: undefined,
  currentSuiteTitleStack: [],
  definitionConfigStack: [],
  suiteTitleStackStack: [],
  configByFullTitle: new Map(),
};

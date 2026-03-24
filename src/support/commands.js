import { createDefaultActionCaptureConfig, mergeActionCaptureConfig, normalizeActionCaptureConfig } from './defaults.js';
import { getGlobalActionCaptureConfig, resolveActionCaptureConfigForRunnable } from './config.js';
import { installActionCaptureListeners, registerActionCaptureWindowHooks } from './runtime.js';
import { actionCaptureState } from './state.js';

function getActiveWindow() {
  return Cypress.state('window') || null;
}

export function startActionCapture(rawConfig = {}) {
  const normalizedConfig = mergeActionCaptureConfig(
    mergeActionCaptureConfig(createDefaultActionCaptureConfig(), getGlobalActionCaptureConfig()),
    rawConfig,
  );

  actionCaptureState.enabled = normalizedConfig.enabled;
  actionCaptureState.currentConfig = normalizedConfig;
  actionCaptureState.actionsBuffer = [];

  const activeWindow = getActiveWindow();
  if (activeWindow) {
    installActionCaptureListeners(activeWindow);
  }

  if (!normalizedConfig.clearLogOnStart) {
    return cy.wrap(null, { log: false });
  }

  return cy.task('clearCapturedActions', null, { log: false });
}

export function stopActionCapture() {
  actionCaptureState.enabled = false;

  const actions = actionCaptureState.actionsBuffer.splice(0, actionCaptureState.actionsBuffer.length);
  if (!actions.length) {
    return cy.wrap(0, { log: false });
  }

  return cy.task('appendCapturedActions', actions, { log: false });
}

function registerActionCaptureCommands() {
  Cypress.Commands.add('startActionCapture', (options = {}) =>
    startActionCapture(normalizeActionCaptureConfig(options)),
  );
  Cypress.Commands.add('stopActionCapture', stopActionCapture);

  Cypress.Commands.add('startManualRecording', (options = {}) =>
    startActionCapture(normalizeActionCaptureConfig(options)),
  );
  Cypress.Commands.add('stopManualRecording', stopActionCapture);
}

function registerActionCaptureHooks() {
  beforeEach(function () {
    const actionCaptureConfig = resolveActionCaptureConfigForRunnable(this.currentTest);
    if (!actionCaptureConfig.enabled) {
      return null;
    }

    return startActionCapture(actionCaptureConfig);
  });

  afterEach(function () {
    const actionCaptureConfig = resolveActionCaptureConfigForRunnable(this.currentTest);
    if (!actionCaptureConfig.enabled) {
      return null;
    }

    return stopActionCapture();
  });
}

export function registerActionCaptureSupport() {
  if (actionCaptureState.supportRegistered) {
    return;
  }

  actionCaptureState.supportRegistered = true;

  registerActionCaptureWindowHooks();
  registerActionCaptureCommands();
  registerActionCaptureHooks();
}

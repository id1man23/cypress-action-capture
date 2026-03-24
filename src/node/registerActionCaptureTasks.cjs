const { createFileActionCaptureStore } = require('./createFileActionCaptureStore.cjs');
module.exports = (on, config = {}) => {
  const store = createFileActionCaptureStore(config);

  on('task', {
    appendCapturedActions(actions) {
      if (!Array.isArray(actions)) return 0;
      return store.appendActions(actions);
    },
    appendCapturedAction(action) {
      return store.appendActions([action]);
    },
    clearCapturedActions() {
      return store.clear();
    },
    getCapturedActionsLogPath() {
      return store.getLogFilePath();
    },
    logActionsBatch(actions) {
      if (!Array.isArray(actions)) return 0;
      return store.appendActions(actions);
    },
    logAction(action) {
      return store.appendActions([action]);
    },
    clearRecordedActions() {
      return store.clear();
    },
  });
};

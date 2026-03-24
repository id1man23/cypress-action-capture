const fs = require('fs');
const path = require('path');

function createFileActionCaptureStore(config = {}) {
  const projectRoot = config.projectRoot || process.cwd();
  const logFileName =
    config.expose?.actionCaptureLogFileName || config.env?.actionCaptureLogFileName || 'cypress-action-capture.log';
  const logFilePath = path.join(projectRoot, logFileName);

  return {
    appendActions(actions) {
      if (!actions || actions.length === 0) return 0;

      const lines = actions.map((item) => JSON.stringify(item)).join('\n') + '\n';
      fs.appendFileSync(logFilePath, lines, { encoding: 'utf8' });
      return actions.length;
    },
    clear() {
      fs.writeFileSync(logFilePath, '', { encoding: 'utf8' });
      return null;
    },
    getLogFilePath() {
      return logFilePath;
    },
  };
}

module.exports = {
  createFileActionCaptureStore,
};

// Info: Tour: the app driven by a server, page after page, for images of
// the app on a device. Polls `GET <server>/command` for `{ href, records }`.
// A new command writes each record into the storage of the device and then
// opens the page. iOS confirms a link that comes from outside the app with a
// dialog that no simulator command can tap, so a capture run steers the app
// from here. Only a host that was built with the server address renders this.
import { useLib } from './contexts/lib-context.js';


/********************************************************************
Tour: draws nothing, and opens the page of each new command.

@param {Object} props          - React props
@param {String} props.server   - Server origin, e.g. http://localhost:8787
@param {Number} [props.pollMs] - Poll interval (default 1000)

@return {Object} - React element, always null
*********************************************************************/
export default function Tour (props) {

  // Init the container
  const Lib = useLib();
  const React = Lib.React;

  // Poll the server, and act only on a command that differs from the last one
  React.useEffect(function () {

    // Hold the last command of the server
    let stopped = false;
    let current = null;

    // Ask the server one time
    const tick = function () {

      // Ask the server for its command
      fetch(props.server + '/command').then(function (response) {
        // Return the parsed answer
        return response.json();
      }).then(function (next) {

        // Leave when the app is gone, or when there is no command
        if (stopped || Lib.Utils.isNullOrUndefined(next)) {
          return;
        }

        // Read the command as one text
        const key = JSON.stringify(next);

        // Leave when the command did not change
        if (key === current) {
          return;
        }

        // Keep the command as the last one
        current = key;

        // Write each record of the command into the storage of the device
        Object.keys(next.records || {}).forEach(function (name) {
          // Write one record
          Lib.Storage.writeRecordSync(name, next.records[name]);
        });

        // Open the page of the command
        Lib.Navigation.navigate(next.href);

      }).catch(function () {
        // The server is not up yet: the next tick asks again
      });

    };

    // Ask now and at each interval
    tick();
    const timer = setInterval(tick, props.pollMs || 1000);

    // Return the cleanup of the poll
    return function () {
      // Stop the poll
      stopped = true;
      clearInterval(timer);
    };

  }, [Lib, props.server, props.pollMs]);

  // Draw nothing
  return null;

}

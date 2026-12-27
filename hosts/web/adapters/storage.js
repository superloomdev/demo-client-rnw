// Info: Web adapter for the Storage slot. The key-value store of the device
// is the local storage of the browser, through the Superloom helper module.
// Shared source never imports the module: it reads `Lib.Storage`.
import kvLocalstorage from '@superloomdev/js-client-helper-kv-localstorage';


export default function (Lib, config) {

  // Return the store of the namespace of the app
  return kvLocalstorage({ Utils: Lib.Utils, Debug: Lib.Debug }, { NAMESPACE: config.NAMESPACE, STORE: 'local' });

};

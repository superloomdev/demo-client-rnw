// Info: Test-tier adapter for the Storage slot. The real helper module of
// the web host, over an engine in memory with the interface of the Web
// Storage of a browser. So the Node tests also test the module.
import kvLocalstorage from '@superloomdev/js-client-helper-kv-localstorage';


/********************************************************************
An engine in memory with the Web Storage interface.

@return {Object} - { getItem, setItem, removeItem, key, clear, length }
*********************************************************************/
export function createMemoryEngine () {

  const map = new Map();

  return {
    getItem: function (key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem: function (key, value) {
      map.set(key, String(value));
    },
    removeItem: function (key) {
      map.delete(key);
    },
    key: function (index) {
      return Array.from(map.keys())[index] === undefined ? null : Array.from(map.keys())[index];
    },
    clear: function () {
      map.clear();
    },
    get length () {
      return map.size;
    }
  };

}


export default function (Lib, config) {

  return kvLocalstorage({ Utils: Lib.Utils, Debug: Lib.Debug, WebStorage: createMemoryEngine() }, { NAMESPACE: config.NAMESPACE, STORE: 'local' });

};

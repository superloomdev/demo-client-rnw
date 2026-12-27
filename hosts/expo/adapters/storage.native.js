// Info: Expo adapter for the Storage slot on iOS and Android. The key-value
// store of the device is MMKV, through the Superloom helper module. The
// engine class comes from `react-native-mmkv` and reaches the module by
// injection. Shared source never imports either: it reads `Lib.Storage`.
import { MMKV } from 'react-native-mmkv';
import kvMmkv from '@superloomdev/js-rn-helper-kv-mmkv';


export default function (Lib, config) {

  // Return the store of the namespace of the app
  return kvMmkv({ Utils: Lib.Utils, Debug: Lib.Debug, MMKV: MMKV }, { NAMESPACE: config.NAMESPACE, INSTANCE_ID: 'superloom-demo' });

};

// Info: The record list of one app on the device. An app keeps its records
// as one array under one key of `Lib.Storage`. This file reads and writes
// that array and makes the id of a new record.


/********************************************************************
Build the record list of one key.

@param {Object} Lib - The container (`Storage`, `Utils`, `Debug`)
@param {String} key - The storage key of the app, e.g. 'tasks'

@return {Object} - { list, save, createId }
*********************************************************************/
export default function records (Lib, key) {

  // Count the ids of this session, so that two records of one millisecond differ
  let counter = 0;

  // Return the interface of the list
  return {

    // Read each record. An absent key, or a value that is no array, is an empty list
    list: function () {

      // Read the key from the device
      const result = Lib.Storage.getRecordSync(key);

      // Report a failed read and go on with an empty list
      if (result.success !== true) {
        Lib.Debug.warn('storage: the read of "' + key + '" failed', result.error);
        return [];
      }

      // Return the stored array
      return Lib.Utils.isArray(result.value) ? result.value : [];

    },

    // Write each record. Returns true when the device took the write
    save: function (list) {

      // Write the array under the key
      const result = Lib.Storage.writeRecordSync(key, list);

      // Report a failed write
      if (result.success !== true) {
        Lib.Debug.warn('storage: the write of "' + key + '" failed', result.error);
      }

      // Return the result of the write
      return result.success === true;

    },

    // Make the id of a new record
    createId: function () {

      // Join the time and the counter of the session
      counter += 1;

      // Return the id
      return Lib.Utils.getUnixTimeInMilliSeconds().toString(36) + '-' + counter.toString(36);

    }

  };

}

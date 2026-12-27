// Info: The data of the Tasks app. Each function reads the list from the
// device, changes it and writes it back, and returns the new list. A task
// is { id, title, done, created_at }.
import records from '../app-core/records.js';

// The filters of the list, in the order of the switcher
export const FILTERS = Object.freeze(['all', 'open', 'done']);


/********************************************************************
Build the tasks store.

@param {Object} Lib - The container

@return {Object} - { list, add, rename, toggle, remove, filter, count }
*********************************************************************/
export default function tasksStore (Lib) {

  // Init the record list of the app
  const store = records(Lib, 'tasks');

  // Change the list on the device and return the new list
  const update = function (change) {

    // Apply the change and write the result
    const next = change(store.list());
    store.save(next);

    // Return the new list
    return next;

  };

  // Return the interface of the store
  return {

    // Read each task, the newest first
    list: store.list,

    // Add a task. A title of white space only adds nothing
    add: function (title) {

      // Drop the white space around the title
      const text = Lib.Utils.isString(title) ? title.trim() : '';

      // Leave the list as it is for an empty title
      if (Lib.Utils.isEmptyString(text)) {
        return store.list();
      }

      // Put the new task before the others
      return update(function (list) {
        // Return the list with the new task
        return [{ id: store.createId(), title: text, done: false, created_at: Lib.Utils.getUnixTimeInMilliSeconds() }].concat(list);
      });

    },

    // Give a task a new title. An empty title changes nothing
    rename: function (id, title) {

      // Drop the white space around the title
      const text = Lib.Utils.isString(title) ? title.trim() : '';

      // Leave the list as it is for an empty title
      if (Lib.Utils.isEmptyString(text)) {
        return store.list();
      }

      // Change the title of the task
      return update(function (list) {
        // Return the list with the new title
        return list.map(function (task) {
          // Return the changed task, or the task as it is
          return task.id === id ? Object.assign({}, task, { title: text }) : task;
        });
      });

    },

    // Turn a task from open to done, or back
    toggle: function (id) {

      // Change the state of the task
      return update(function (list) {
        // Return the list with the new state
        return list.map(function (task) {
          // Return the changed task, or the task as it is
          return task.id === id ? Object.assign({}, task, { done: task.done !== true }) : task;
        });
      });

    },

    // Delete a task
    remove: function (id) {

      // Take the task out of the list
      return update(function (list) {
        // Return the list without the task
        return list.filter(function (task) {
          // Keep each other task
          return task.id !== id;
        });
      });

    },

    // Select the tasks of one filter: 'all', 'open' or 'done'
    filter: function (list, name) {

      // Return the tasks that the filter names
      return list.filter(function (task) {
        // Keep a task of the filter
        return name === 'all' || (name === 'done') === (task.done === true);
      });

    },

    // Count the tasks of each filter
    count: function (list) {

      // Count the tasks that are done
      const done = list.filter(function (task) {
        // Keep a task that is done
        return task.done === true;
      }).length;

      // Return the three counts
      return { all: list.length, open: list.length - done, done: done };

    }

  };

}

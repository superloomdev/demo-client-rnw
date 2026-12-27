// Info: Tasks: a list of tasks on the device. Add, rename, complete, delete,
// and a filter (all, open, done). The data goes through `tasks-store.js` to
// `Lib.Storage`. Each control is a component of the library.
import { useLib } from '../app-core/contexts/lib-context.js';
import Scene from '../app-core/Scene.js';
import tasksStore, { FILTERS } from './tasks-store.js';

// The label of each filter
const LABELS = Object.freeze({ all: 'All', open: 'Open', done: 'Done' });


/********************************************************************
Tasks screen.

@return {Object} - React element
*********************************************************************/
export default function TasksScreen () {

  // Init the container, the theme controller and the store
  const Lib = useLib();
  const React = Lib.React;
  const { View, ScrollView } = Lib.ReactNative;
  const ctx = Lib.ThemeContext.useThemeController();
  const R = ctx.Registry;
  const store = React.useMemo(function () {
    // Return the store of this container
    return tasksStore(Lib);
  }, [Lib]);

  // Hold the list, the draft of a new task, the filter and the open dialog
  const [tasks, setTasks] = React.useState(store.list);
  const [draft, setDraft] = React.useState('');
  const [filter, setFilter] = React.useState(0);
  const [renaming, setRenaming] = React.useState(null); // { id, title }
  const [deleting, setDeleting] = React.useState(null); // the task

  // Count the tasks and select those of the filter
  const counts = store.count(tasks);
  const visible = store.filter(tasks, FILTERS[filter]);

  // Add the draft as a task and clear the field
  const add = function () {

    // Write the task and show the new list
    setTasks(store.add(draft));
    setDraft('');
  };

  // Close the rename dialog with no change
  const closeRename = function () {

    // Forget the task of the dialog
    setRenaming(null);
  };

  // Close the delete dialog with no change
  const closeDelete = function () {

    // Forget the task of the dialog
    setDeleting(null);
  };

  // Render the screen
  return React.createElement(Scene, { testID: 'tasks', title: 'Tasks' },
    React.createElement(ScrollView, { contentContainerStyle: { padding: 24, gap: 16, maxWidth: 640, width: '100%', alignSelf: 'center' } },
      React.createElement(View, { style: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 } },
        React.createElement(View, { style: { flex: 1 } },
          React.createElement(R.TextInput, { testID: 'tasks-draft', accessibilityLabel: 'New task', placeholder: 'What do you need to do?', value: draft, onChangeText: setDraft })),
        React.createElement(R.Button, { testID: 'tasks-add', kind: 'primary', size: 'lg', disabled: Lib.Utils.isEmptyString(draft.trim()), onPress: add, children: 'Add' })),
      React.createElement(R.ContentSwitcher, {
        testID: 'tasks-filter',
        accessibilityLabel: 'Filter',
        selectedIndex: filter,
        items: FILTERS.map(function (name) {
          // Return the item of this filter with its count
          return { text: LABELS[name] + ' (' + counts[name] + ')' };
        }),
        onChange: function (change) {

          // Show the tasks of the selected filter
          setFilter(Lib.Utils.isNumber(change) ? change : change.selectedIndex);
        }
      }),
      Lib.Utils.isEmptyArray(visible)
        ? React.createElement(R.Callout, {
          testID: 'tasks-empty', kind: 'info', lowContrast: true,
          title: Lib.Utils.isEmptyArray(tasks) ? 'No tasks yet' : 'No ' + LABELS[FILTERS[filter]].toLowerCase() + ' tasks',
          subtitle: Lib.Utils.isEmptyArray(tasks) ? 'Add your first task above.' : 'Select another filter to see the other tasks.'
        })
        : React.createElement(View, { testID: 'tasks-list', accessibilityRole: 'list' },
          visible.map(function (task) {
            // Return the row of this task
            return React.createElement(View, {
              key: task.id, testID: 'task-row', dataSet: { done: String(task.done === true) }, accessibilityRole: 'listitem',
              style: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, borderBottomWidth: 1, borderColor: ctx.theme['color.border_subtle_00'] }
            },
            React.createElement(View, { style: { flex: 1 } },
              React.createElement(R.Checkbox, {
                testID: 'task-done', label: task.title, checked: task.done === true,
                onChange: function () {

                  // Turn the task from open to done, or back
                  setTasks(store.toggle(task.id));
                }
              })),
            React.createElement(R.OverflowMenu, {
              testID: 'task-menu', size: 'md', iconDescription: 'Actions of ' + task.title, flipped: true,
              items: [
                {
                  label: 'Rename',
                  onPress: function () {

                    // Open the rename dialog with the title of the task
                    setRenaming({ id: task.id, title: task.title });
                  }
                },
                {
                  label: 'Delete', danger: true, divider: true,
                  onPress: function () {

                    // Ask before the task is deleted
                    setDeleting(task);
                  }
                }
              ]
            }));
          }))),
    React.createElement(R.Modal, {
      testID: 'tasks-rename', open: renaming !== null, title: 'Rename the task', size: 'sm', onClose: closeRename,
      actions: [
        { label: 'Cancel', onPress: closeRename },
        {
          label: 'Save',
          disabled: renaming === null || Lib.Utils.isEmptyString(renaming.title.trim()),
          onPress: function () {

            // Write the new title and close the dialog
            setTasks(store.rename(renaming.id, renaming.title));
            setRenaming(null);
          }
        }
      ]
    },
    renaming === null ? null : React.createElement(R.TextInput, {
      testID: 'tasks-rename-title', label: 'Title', value: renaming.title,
      onChangeText: function (title) {

        // Keep the text of the field
        setRenaming({ id: renaming.id, title: title });
      }
    })),
    React.createElement(R.Modal, {
      testID: 'tasks-delete', open: deleting !== null, title: 'Delete the task?', size: 'xs', alert: true, onClose: closeDelete,
      actions: [
        { label: 'Cancel', onPress: closeDelete },
        {
          label: 'Delete', kind: 'danger',
          onPress: function () {

            // Delete the task and close the dialog
            setTasks(store.remove(deleting.id));
            setDeleting(null);
          }
        }
      ]
    },
    deleting === null ? null : React.createElement(R.Text, { children: '"' + deleting.title + '" is removed from this device.' })));

}

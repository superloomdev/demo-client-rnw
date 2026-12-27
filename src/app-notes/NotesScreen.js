// Info: Notes: the notes on the device. The list has a search field and a
// button for a new note. A press on a note opens it in the editor. The data
// goes through `notes-store.js` to `Lib.Storage`. Each control is a
// component of the library.
import { useLib } from '../app-core/contexts/lib-context.js';
import Scene from '../app-core/Scene.js';
import { getHref } from '../app-core/href.js';
import notesStore from './notes-store.js';

// The route id of a note that is not written yet
export const NEW_NOTE = 'new';


/********************************************************************
Notes list screen.

@return {Object} - React element
*********************************************************************/
export default function NotesScreen () {

  // Init the container, the theme controller and the store
  const Lib = useLib();
  const React = Lib.React;
  const { View, ScrollView } = Lib.ReactNative;
  const ctx = Lib.ThemeContext.useThemeController();
  const R = ctx.Registry;
  const store = React.useMemo(function () {
    // Return the store of this container
    return notesStore(Lib);
  }, [Lib]);

  // Hold the list and the search text
  const [notes] = React.useState(store.list);
  const [query, setQuery] = React.useState('');
  const visible = store.search(notes, query);

  // Open the editor for one note, or for a new one
  const open = function (id) {

    // Return the press handler of this note
    return function () {
      // Open the editor page
      Lib.Navigation.navigate(getHref('/notes/' + encodeURIComponent(id), ctx));
    };
  };

  // Render the screen
  return React.createElement(Scene, { testID: 'notes', title: 'Notes' },
    React.createElement(ScrollView, { contentContainerStyle: { padding: 24, gap: 16, maxWidth: 640, width: '100%', alignSelf: 'center' } },
      React.createElement(View, { style: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 } },
        React.createElement(View, { style: { flex: 1 } },
          React.createElement(R.Search, {
            testID: 'notes-search', label: 'Search', placeholder: 'Search the notes', value: query, onChangeText: setQuery,
            onClear: function () {

              // Show each note again
              setQuery('');
            }
          })),
        React.createElement(R.Button, { testID: 'notes-new', kind: 'primary', size: 'md', icon: 'add', onPress: open(NEW_NOTE), children: 'New note' })),
      Lib.Utils.isEmptyArray(visible)
        ? React.createElement(R.Callout, {
          testID: 'notes-empty', kind: 'info', lowContrast: true,
          title: Lib.Utils.isEmptyArray(notes) ? 'No notes yet' : 'No note has this text',
          subtitle: Lib.Utils.isEmptyArray(notes) ? 'Write your first note with the button above.' : 'Change the search text to see other notes.'
        })
        : React.createElement(View, { testID: 'notes-list', style: { gap: 8 } },
          visible.map(function (note) {
            // Return the card of this note
            return React.createElement(R.ClickableTile, { key: note.id, testID: 'note-card', onPress: open(note.id) },
              React.createElement(View, { style: { gap: 4 } },
                React.createElement(R.Section, { level: 5 },
                  React.createElement(R.Heading, { children: note.title })),
                React.createElement(R.Text, { children: store.getPreview(note) }),
                React.createElement(R.Text, { children: new Date(note.updated_at).toISOString().slice(0, 10) })));
          }))));

}

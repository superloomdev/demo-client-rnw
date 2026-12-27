// Info: NoteEditor: one note of the Notes app, or a new one. A title, a
// body, Save and Delete. Each control is a component of the library.
import { useLib } from '../app-core/contexts/lib-context.js';
import Scene from '../app-core/Scene.js';
import { getHref } from '../app-core/href.js';
import notesStore from './notes-store.js';
import { NEW_NOTE } from './NotesScreen.js';


/********************************************************************
Note editor screen.

@param {Object} props        - React props
@param {String} props.noteId - The id of the note, or 'new'

@return {Object} - React element
*********************************************************************/
export default function NoteEditor (props) {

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

  // Read the note of the route one time
  const isNew = props.noteId === NEW_NOTE;
  const [note] = React.useState(function () {
    // Return the stored note, or nothing for a new one
    return isNew ? null : store.get(props.noteId);
  });

  // Hold the text of both fields and the state of the delete dialog
  const [title, setTitle] = React.useState(note === null ? '' : note.title);
  const [body, setBody] = React.useState(note === null ? '' : note.body);
  const [deleting, setDeleting] = React.useState(false);

  // Go back to the list
  const close = function () {

    // Open the list page
    Lib.Navigation.navigate(getHref('/notes', ctx));
  };

  // Close the delete dialog with no change
  const closeDelete = function () {

    // Hide the dialog
    setDeleting(false);
  };

  // Say that the note of the address is not on this device
  if (!isNew && note === null) {
    return React.createElement(Scene, { testID: 'note-editor', title: 'Note', back: '/notes' },
      React.createElement(View, { style: { padding: 24 } },
        React.createElement(R.Callout, { testID: 'note-missing', kind: 'warning', lowContrast: true, title: 'This note is not on this device', subtitle: 'Go back to the list of notes.' })));
  }

  // Render the editor
  return React.createElement(Scene, { testID: 'note-editor', title: isNew ? 'New note' : 'Note', back: '/notes' },
    React.createElement(ScrollView, { contentContainerStyle: { padding: 24, gap: 16, maxWidth: 640, width: '100%', alignSelf: 'center' } },
      React.createElement(R.TextInput, { testID: 'note-title', label: 'Title', placeholder: 'Untitled', value: title, onChangeText: setTitle }),
      React.createElement(R.TextArea, { testID: 'note-body', label: 'Note', placeholder: 'Write here', rows: 10, value: body, onChangeText: setBody }),
      React.createElement(View, { style: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' } },
        React.createElement(R.Button, {
          testID: 'note-save', kind: 'primary', size: 'md', children: 'Save',
          disabled: Lib.Utils.isEmptyString(title.trim()) && Lib.Utils.isEmptyString(body.trim()),
          onPress: function () {

            // Write the note and go back to the list
            store.save(isNew ? undefined : props.noteId, title, body);
            close();
          }
        }),
        isNew ? null : React.createElement(R.Button, {
          testID: 'note-delete', kind: 'danger_tertiary', size: 'md', children: 'Delete',
          onPress: function () {

            // Ask before the note is deleted
            setDeleting(true);
          }
        }))),
    React.createElement(R.Modal, {
      testID: 'note-delete-dialog', open: deleting, title: 'Delete the note?', size: 'xs', alert: true, onClose: closeDelete,
      actions: [
        { label: 'Cancel', onPress: closeDelete },
        {
          label: 'Delete', kind: 'danger',
          onPress: function () {

            // Delete the note and go back to the list
            store.remove(props.noteId);
            close();
          }
        }
      ]
    },
    React.createElement(R.Text, { children: 'The note is removed from this device.' })));

}

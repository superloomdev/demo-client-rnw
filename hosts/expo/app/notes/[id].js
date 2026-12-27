// Info: /notes/<id> - one note in the editor, from shared source.
import { useLocalSearchParams } from 'expo-router';
import NoteEditor from '../../../../src/app-notes/NoteEditor.js';


export default function NoteRoute () {

  // Read the id from the route
  const params = useLocalSearchParams();

  // Render the shared editor. The key makes a new editor for each note
  return <NoteEditor key={params.id} noteId={params.id} />;

}

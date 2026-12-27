// Info: The data of the Notes app. Each function reads the list from the
// device, changes it and writes it back. A note is { id, title, body, updated_at }.
import records from '../app-core/records.js';


/********************************************************************
Build the notes store.

@param {Object} Lib - The container

@return {Object} - { list, get, save, remove, search, getPreview }
*********************************************************************/
export default function notesStore (Lib) {

  // Init the record list of the app
  const store = records(Lib, 'notes');

  // Return the interface of the store
  return {

    // Read each note, the last changed first
    list: store.list,

    // Read one note, or null when the id is not there
    get: function (id) {

      // Find the note of the id
      const note = store.list().find(function (entry) {
        // Compare one note
        return entry.id === id;
      });

      // Return the note
      return note === undefined ? null : note;

    },

    // Write a note. With no id it is a new note. Returns the written note,
    // or null when the title and the body are both empty
    save: function (id, title, body) {

      // Drop the white space around the title
      const heading = Lib.Utils.isString(title) ? title.trim() : '';
      const text = Lib.Utils.isString(body) ? body : '';

      // Write nothing for an empty note
      if (Lib.Utils.isEmptyString(heading) && Lib.Utils.isEmptyString(text.trim())) {
        return null;
      }

      // Build the note with the time of this change
      const note = {
        id: Lib.Utils.isString(id) ? id : store.createId(),
        title: Lib.Utils.isEmptyString(heading) ? 'Untitled' : heading,
        body: text,
        updated_at: Lib.Utils.getUnixTimeInMilliSeconds()
      };

      // Put the note before each other note
      store.save([note].concat(store.list().filter(function (entry) {
        // Keep each other note
        return entry.id !== note.id;
      })));

      // Return the written note
      return note;

    },

    // Delete a note. Returns the new list
    remove: function (id) {

      // Take the note out of the list
      const next = store.list().filter(function (entry) {
        // Keep each other note
        return entry.id !== id;
      });
      store.save(next);

      // Return the new list
      return next;

    },

    // Select the notes whose title or body has the text, with no regard to case
    search: function (list, query) {

      // Drop the white space around the text
      const text = Lib.Utils.isString(query) ? query.trim().toLowerCase() : '';

      // Return each note for an empty text
      if (Lib.Utils.isEmptyString(text)) {
        return list;
      }

      // Return the notes that have the text
      return list.filter(function (note) {
        // Search the title and the body
        return note.title.toLowerCase().includes(text) || note.body.toLowerCase().includes(text);
      });

    },

    // Return the first line of the body that has text, cut at 80 characters
    getPreview: function (note) {

      // Find the first line with text
      const line = note.body.split('\n').map(function (entry) {
        // Drop the white space around the line
        return entry.trim();
      }).find(function (entry) {
        // Keep a line with text
        return !Lib.Utils.isEmptyString(entry);
      });

      // Return an empty text for a body with no text
      if (line === undefined) {
        return '';
      }

      // Return the line, cut when it is long
      return line.length > 80 ? line.slice(0, 80) + '...' : line;

    }

  };

}

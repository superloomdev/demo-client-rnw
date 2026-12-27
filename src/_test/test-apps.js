// Info: The apps of the super app in the Node test host: the storage slot
// through the real helper module, the shape registry, the stores of Tasks
// and Notes, and the launcher and both app screens under the test renderer.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

import appLoader from '../app-core/loader.js';
import superApp from '../app-core/super-app.js';
import records from '../app-core/records.js';
import { getHref } from '../app-core/href.js';
import tasksStore, { FILTERS } from '../app-tasks/tasks-store.js';
import notesStore from '../app-notes/notes-store.js';
import { LibCtx } from '../app-core/contexts/lib-context.js';
import Launcher from '../app-launcher/Launcher.js';
import TasksScreen from '../app-tasks/TasksScreen.js';
import NotesScreen from '../app-notes/NotesScreen.js';
import NoteEditor from '../app-notes/NoteEditor.js';
import { HIGHLIGHTS } from '../app-showcase-components/Highlights.js';
import Tour from '../app-core/Tour.js';
import navigationAdapter from './adapters/navigation.js';
import fontsAdapter from './adapters/fonts.js';
import storageAdapter from './adapters/storage.js';

const ADAPTERS = { Navigation: navigationAdapter, Fonts: fontsAdapter, Storage: storageAdapter };

// A fresh container: its storage is empty
function build () {
  return appLoader(ADAPTERS).Lib;
}

// Render a screen inside the container and its theme
function render (Lib, element) {
  let renderer;
  act(function () {
    renderer = TestRenderer.create(React.createElement(LibCtx.Provider, { value: Lib },
      React.createElement(Lib.ThemeContext.ThemeProvider, { profile: 'carbon' }, element)));
  });
  return renderer;
}

// Find the nodes of one test id that are host elements or composites with the prop
function byTestId (renderer, id) {
  return renderer.root.findAll(function (node) {
    return node.props.testID === id && typeof node.type !== 'string';
  }, { deep: false });
}


describe('storage slot', function () {

  test('the loader refuses a host with no Storage adapter', function () {
    assert.throws(function () {
      appLoader({ Navigation: navigationAdapter, Fonts: fontsAdapter });
    }, { name: 'TypeError', message: 'loader: missing or invalid adapter slots: Storage' });
  });

  test('Lib.Storage is the helper module: a value written is read back, and the namespace is the config one', function () {
    const Lib = build();
    assert.equal(Lib.Config.storage.NAMESPACE, 'superloom-demo');
    assert.deepEqual(Lib.Storage.getRecordSync('absent'), { success: true, value: null, found: false, error: null });
    assert.equal(Lib.Storage.writeRecordSync('k', [{ a: 1 }]).success, true);
    const read = Lib.Storage.getRecordSync('k');
    assert.equal(read.found, true);
    assert.deepEqual(read.value, [{ a: 1 }]);
    assert.equal(Lib.Storage.deleteRecordSync('k').success, true);
    assert.equal(Lib.Storage.getRecordSync('k').found, false);
  });

  test('two containers do not share data', function () {
    const first = build();
    first.Storage.writeRecordSync('k', 1);
    assert.equal(build().Storage.getRecordSync('k').found, false);
  });

  test('the record list reads an absent key and a value of another type as an empty list', function () {
    const Lib = build();
    const list = records(Lib, 'things');
    assert.deepEqual(list.list(), []);
    Lib.Storage.writeRecordSync('things', 'not a list');
    assert.deepEqual(list.list(), []);
    assert.equal(list.save([{ id: 'a' }]), true);
    assert.deepEqual(list.list(), [{ id: 'a' }]);
    assert.notEqual(list.createId(), list.createId());
  });

});


describe('shape registry', function () {

  test('super mode lists the three shapes in config order and opens the launcher', function () {
    const Lib = build();
    assert.deepEqual(Lib.SuperApp.listShapes().map(function (shape) {
      return shape.key + ' ' + shape.route;
    }), ['tasks /tasks', 'notes /notes', 'showcase /showcase']);
    assert.deepEqual(Lib.SuperApp.determineApp(), { mode: 'super', shape: null });
    assert.equal(Lib.SuperApp.getShape('notes').label, 'Notes');
    assert.equal(Lib.SuperApp.getShape('nothing'), null);
  });

  test('a lean build opens its one shape, and an unknown key leaves the list', function () {
    const Lib = build();
    const lean = superApp(Lib, { super_app: { MODE: 'lean', AVAILABLE_SHAPES: ['notes', 'ghost'], APP_SHAPE: 'notes' } });
    assert.equal(lean.determineApp().mode, 'lean');
    assert.equal(lean.determineApp().shape.route, '/notes');
    assert.deepEqual(lean.listShapes().map(function (shape) {
      return shape.key;
    }), ['notes']);
    const fallback = superApp(Lib, { super_app: { MODE: 'lean', AVAILABLE_SHAPES: ['tasks'], APP_SHAPE: 'ghost' } });
    assert.equal(fallback.determineApp().shape.key, 'tasks');
  });

});


describe('tasks store', function () {

  test('add puts the newest first, trims the title and refuses an empty one', function () {
    const store = tasksStore(build());
    assert.deepEqual(store.add('   '), []);
    store.add('  first ');
    const list = store.add('second');
    assert.deepEqual(list.map(function (task) {
      return task.title + ' ' + task.done;
    }), ['second false', 'first false']);
    assert.notEqual(list[0].id, list[1].id);
    assert.deepEqual(store.list(), list);
  });

  test('toggle, rename and remove change one task and write the list', function () {
    const store = tasksStore(build());
    store.add('a');
    const id = store.add('b')[0].id;
    assert.equal(store.toggle(id)[0].done, true);
    assert.equal(store.toggle(id)[0].done, false);
    assert.equal(store.rename(id, ' c ')[0].title, 'c');
    assert.equal(store.rename(id, ' ')[0].title, 'c');
    assert.deepEqual(store.remove(id).map(function (task) {
      return task.title;
    }), ['a']);
    assert.equal(store.list().length, 1);
  });

  test('the filters and the counts agree', function () {
    const store = tasksStore(build());
    store.add('a');
    store.add('b');
    const list = store.toggle(store.add('c')[0].id);
    assert.deepEqual(FILTERS, ['all', 'open', 'done']);
    assert.deepEqual(store.count(list), { all: 3, open: 2, done: 1 });
    assert.deepEqual(store.filter(list, 'done').map(function (task) {
      return task.title;
    }), ['c']);
    assert.deepEqual(store.filter(list, 'open').map(function (task) {
      return task.title;
    }), ['b', 'a']);
    assert.equal(store.filter(list, 'all').length, 3);
  });

});


describe('notes store', function () {

  test('save writes a new note, an edit keeps the id and moves the note first', function () {
    const store = notesStore(build());
    assert.equal(store.save(undefined, ' ', '  '), null);
    const first = store.save(undefined, ' Groceries ', 'Milk');
    const second = store.save(undefined, '', 'only a body');
    assert.equal(first.title, 'Groceries');
    assert.equal(second.title, 'Untitled');
    assert.deepEqual(store.list().map(function (note) {
      return note.id;
    }), [second.id, first.id]);
    const edited = store.save(first.id, 'Groceries', 'Milk\nBread');
    assert.equal(edited.id, first.id);
    assert.deepEqual(store.list().map(function (note) {
      return note.id;
    }), [first.id, second.id]);
    assert.equal(store.get(first.id).body, 'Milk\nBread');
    assert.equal(store.get('ghost'), null);
  });

  test('search reads title and body with no regard to case, and remove deletes', function () {
    const store = notesStore(build());
    const a = store.save(undefined, 'Groceries', 'Milk and BREAD');
    store.save(undefined, 'Ideas', 'A walk');
    const list = store.list();
    assert.deepEqual(store.search(list, 'bread').map(function (note) {
      return note.title;
    }), ['Groceries']);
    assert.deepEqual(store.search(list, 'IDEA').map(function (note) {
      return note.title;
    }), ['Ideas']);
    assert.equal(store.search(list, '  ').length, 2);
    assert.equal(store.search(list, 'zzz').length, 0);
    assert.deepEqual(store.remove(a.id).map(function (note) {
      return note.title;
    }), ['Ideas']);
  });

  test('the preview is the first line with text, cut at 80 characters', function () {
    const store = notesStore(build());
    assert.equal(store.getPreview({ body: '\n  \n second line \nthird' }), 'second line');
    assert.equal(store.getPreview({ body: '   ' }), '');
    assert.equal(store.getPreview({ body: 'x'.repeat(90) }), 'x'.repeat(80) + '...');
  });

});


describe('screens', function () {

  test('the launcher draws one card for each shape, and a press opens the app with the theme selection', function () {
    const Lib = build();
    const renderer = render(Lib, React.createElement(Launcher));
    assert.equal(byTestId(renderer, 'launcher-card-tasks').length, 1);
    assert.equal(byTestId(renderer, 'launcher-card-notes').length, 1);
    assert.equal(byTestId(renderer, 'launcher-card-showcase').length, 1);
    act(function () {
      byTestId(renderer, 'launcher-card-notes')[0].props.onPress();
    });
    assert.deepEqual(Lib.Navigation.visited, ['/notes?profile=carbon&scheme=white']);
  });

  test('the address of a page carries the selection', function () {
    assert.equal(getHref('/tasks', { profileName: 'default', schemeName: 'dark', brandName: 'acme' }), '/tasks?profile=default&scheme=dark&brand=acme');
  });

  test('the tasks screen starts empty, adds the draft and shows the stored tasks on the next mount', function () {
    const Lib = build();
    let renderer = render(Lib, React.createElement(TasksScreen));
    assert.equal(byTestId(renderer, 'tasks-empty').length, 1);
    assert.equal(byTestId(renderer, 'tasks-add')[0].props.disabled, true);
    act(function () {
      byTestId(renderer, 'tasks-draft')[0].props.onChangeText('Buy milk');
    });
    assert.equal(byTestId(renderer, 'tasks-add')[0].props.disabled, false);
    act(function () {
      byTestId(renderer, 'tasks-add')[0].props.onPress();
    });
    assert.equal(byTestId(renderer, 'task-done').length, 1);
    assert.equal(byTestId(renderer, 'task-done')[0].props.label, 'Buy milk');
    assert.equal(byTestId(renderer, 'tasks-draft')[0].props.value, '');
    act(function () {
      byTestId(renderer, 'task-done')[0].props.onChange(true);
    });
    assert.equal(byTestId(renderer, 'task-done')[0].props.checked, true);
    act(function () {
      renderer.unmount();
    });
    renderer = render(Lib, React.createElement(TasksScreen));
    assert.equal(byTestId(renderer, 'task-done')[0].props.checked, true);
  });

  test('the notes screens write a note and list it', function () {
    const Lib = build();
    let renderer = render(Lib, React.createElement(NoteEditor, { noteId: 'new' }));
    assert.equal(byTestId(renderer, 'note-save')[0].props.disabled, true);
    assert.equal(byTestId(renderer, 'note-delete').length, 0);
    act(function () {
      byTestId(renderer, 'note-title')[0].props.onChangeText('Ideas');
    });
    act(function () {
      byTestId(renderer, 'note-save')[0].props.onPress();
    });
    assert.deepEqual(Lib.Navigation.visited, ['/notes?profile=carbon&scheme=white']);
    renderer = render(Lib, React.createElement(NotesScreen));
    assert.equal(byTestId(renderer, 'note-card').length, 1);
    renderer = render(Lib, React.createElement(NoteEditor, { noteId: 'ghost' }));
    assert.equal(byTestId(renderer, 'note-missing').length, 1);
  });

  test('each highlight is a component that the library builds', function () {
    const names = build().Components.catalog.map(function (entry) {
      return entry.name;
    });
    assert.equal(HIGHLIGHTS.length, 18);
    assert.deepEqual(HIGHLIGHTS.filter(function (name) {
      return !names.includes(name);
    }), []);
  });

});


describe('tour', function () {

  test('a new command writes its records and opens its page one time; the same command does nothing more', async function () {

    // Stub the server: GET /command answers the current command
    let command = null;
    const realFetch = globalThis.fetch;
    globalThis.fetch = async function (url) {
      assert.equal(url, 'http://stub/command');
      return { ok: true, json: async function () {
        return command;
      } };
    };
    const wait = function (ms) {
      return act(async function () {
        await new Promise(function (done) {
          setTimeout(done, ms);
        });
      });
    };

    const Lib = build();
    let renderer;
    try {
      await act(async function () {
        renderer = TestRenderer.create(React.createElement(LibCtx.Provider, { value: Lib },
          React.createElement(Tour, { server: 'http://stub', pollMs: 20 })));
      });

      // No command: nothing opens
      await wait(60);
      assert.deepEqual(Lib.Navigation.visited, []);
      assert.equal(renderer.toJSON(), null);

      // One command: its record is on the device and its page is open, one time
      command = { href: '/tasks?profile=carbon', records: { tasks: [{ id: 't1', title: 'From the tour', done: false, created_at: 1 }] } };
      await wait(80);
      assert.deepEqual(Lib.Navigation.visited, ['/tasks?profile=carbon']);
      assert.deepEqual(tasksStore(Lib).list().map(function (task) {
        return task.title;
      }), ['From the tour']);

      // A second command with no record opens its page
      command = { href: '/notes' };
      await wait(80);
      assert.deepEqual(Lib.Navigation.visited, ['/tasks?profile=carbon', '/notes']);
    } finally {
      await act(async function () {
        renderer.unmount();
      });
      globalThis.fetch = realFetch;
    }
  });

});

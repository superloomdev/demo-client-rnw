// Info: The shape registry of the super app. One core can open as each of
// its shapes: the launcher lists them, and a lean build opens one of them
// directly. A new shape is one entry here, one app folder and one route.
// The pattern is `docs/languages/js/client/super-app.md` of Superloom.

// The shapes, with what the launcher shows of each
const SHAPES = Object.freeze({
  tasks: Object.freeze({ key: 'tasks', label: 'Tasks', tagline: 'Plan your day and check it off', icon: 'checkmark', route: '/tasks' }),
  notes: Object.freeze({ key: 'notes', label: 'Notes', tagline: 'Write a thought down and find it again', icon: 'edit', route: '/notes' }),
  showcase: Object.freeze({ key: 'showcase', label: 'Components', tagline: 'Each component of the library, live', icon: 'settings', route: '/showcase' })
});


/********************************************************************
Build the super-app interface.

@param {Object} Lib    - The container
@param {Object} Config - The resolved configuration (`super_app`)

@return {Object} - { listShapes, getShape, determineApp }
*********************************************************************/
export default function loader (Lib, Config) {

  // Return the public interface
  return {

    // List each shape that this build can host, in the order of the config
    listShapes: function () {

      // Return the shapes that the config names and the registry has
      return Config.super_app.AVAILABLE_SHAPES.map(function (key) {
        // Return the shape of this key
        return SHAPES[key];
      }).filter(function (shape) {
        // Keep a key that the registry has
        return shape !== undefined;
      });

    },

    // Return one shape, or null for an unknown key
    getShape: function (key) {

      // Return the shape of the key
      return Lib.Utils.isString(key) && SHAPES[key] !== undefined ? SHAPES[key] : null;

    },

    // Decide what the entry opens: the launcher, or one shape
    determineApp: function () {

      // Open the configured shape directly in a lean build
      if (Config.super_app.MODE === 'lean') {
        return { mode: 'lean', shape: SHAPES[Config.super_app.APP_SHAPE] || SHAPES[Config.super_app.AVAILABLE_SHAPES[0]] };
      }

      // Open the launcher
      return { mode: 'super', shape: null };

    }

  };

}

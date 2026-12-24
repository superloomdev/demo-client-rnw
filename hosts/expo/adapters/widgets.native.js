// Info: Expo adapter for the Widgets slot on iOS and Android: the OS widgets
// the component library seats through `shared_libs.adapters`.
// - DatePicker (iOS): the community date picker, drawn in the field where
//   the theme's `anatomy.date_picker_widget` asks for the system widget. No
//   template asks for it on Android, whose picker opens a dialog on mount
//   and so could not sit in a field.
// - FilePicker: the document picker; answers `{ name, size, type }` entries,
//   or null when the person cancels.
// - ActionSheet (iOS): the system action sheet, shown where the theme's
//   `anatomy.action_sheet_widget` asks for it. It draws nothing in the
//   layer; it opens when `open` turns true and is dismissed when it turns
//   false or the sheet unmounts, so a walk that moves on leaves no sheet
//   over the next screen.
import { ActionSheetIOS, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as DocumentPicker from 'expo-document-picker';


/********************************************************************
Open the document picker for the library's FileUploader family. The
picker filters by MIME type only; an extension in `accept` is left to the
library's own validation after the pick.

@param {Object}  Utils            - Lib.Utils
@param {Object}  options          - { accept, multiple }
@param {Array}   options.accept   - Accepted types and extensions
@param {Boolean} options.multiple - Whether several files may be chosen

@return {Promise<Array|null>} - The chosen entries, or null when cancelled
*********************************************************************/
async function pickFiles (Utils, options) {

  // Pass the MIME types the accept list names; none means any file
  const accept = Array.isArray(options.accept) ? options.accept : [];
  const types = accept.filter(function (entry) {
    // Return true for a MIME type
    return typeof entry === 'string' && entry.includes('/');
  });

  // Open the picker
  const result = await DocumentPicker.getDocumentAsync({
    multiple: options.multiple === true,
    type: Utils.isEmptyArray(types) ? '*/*' : types
  });

  // A cancelled pick chooses nothing
  if (result.canceled === true) {
    return null;
  }

  // Return the entries in the library's shape
  return result.assets.map(function (asset) {
    // Return the entry of this file
    return { name: asset.name, size: asset.size, type: typeof asset.mimeType === 'string' ? asset.mimeType : '' };
  });

}


/********************************************************************
Build the system action sheet for the library's ActionSheet.

@param {Object} React - The host's React

@return {Function} - The ActionSheet adapter component
*********************************************************************/
function createActionSheet (React) {

  /********************************************************************
  The system action sheet: opens while `open` is true.

  @param {Object} props - { open, title, body, items, cancelButtonIndex,
                          destructiveButtonIndex }

  @return {null} - Nothing drawn in the layer
  *********************************************************************/
  function SystemActionSheet (props) {

    // Show the sheet while open; a choice calls its option
    React.useEffect(function () {
      // Show nothing while the sheet is closed
      if (props.open !== true) {
        return undefined;
      }

      // Show the system sheet with the options
      ActionSheetIOS.showActionSheetWithOptions({
        cancelButtonIndex: props.cancelButtonIndex,
        destructiveButtonIndex: props.destructiveButtonIndex,
        message: props.body,
        options: props.items.map(function (item) {
          // Return the label of the option
          return item.text;
        }),
        title: props.title
      }, function (index) {
        // Read the chosen option
        const item = props.items[index];

        // Call the handler of the option
        if (item !== undefined && typeof item.onPress === 'function') {
          item.onPress();
        }
      });

      // Closing or unmounting dismisses it
      return function () {
        // Close the sheet
        ActionSheetIOS.dismissActionSheet();
      };
    }, [props.open]);

    // The sheet is the system's
    return null;

  }

  // Return the component
  return SystemActionSheet;

}


export default function (Lib, config) { // eslint-disable-line no-unused-vars

  // The document picker reads the library's own type checks
  const FilePicker = function (options) {

    // Return the picked files
    return pickFiles(Lib.Utils, options);
  };

  // The system widgets this platform carries
  return Platform.OS === 'ios'
    ? { ActionSheet: createActionSheet(Lib.React), DatePicker: DateTimePicker, FilePicker: FilePicker }
    : { FilePicker: FilePicker };

}

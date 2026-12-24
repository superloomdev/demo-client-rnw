// Info: Reads `xcrun simctl list devices available -j` on stdin and prints
// the UDID of the first available iPhone on the newest iOS runtime. For
// `ipad` it prints the first available `iPad Pro 11-inch` on the newest
// runtime that has one - the web references walk its 834/1210 room, so no
// other iPad gives a fair walk. The native gate uses it instead of naming
// a device, because a runner image's simulator set changes between image
// versions.

/* eslint-disable superloom/utils-primitives -- a script of the repository has no Lib.Utils in scope */

let input = '';
process.stdin.on('data', function (chunk) {
  // Collect the input
  input += chunk;
});
process.stdin.on('end', function () {

  // No simulator list means no Xcode simulator runtime on this machine
  if (input.trim() === '') {
    process.stderr.write('pick-simulator: empty input; run with `xcrun simctl list devices available -j |`\n');
    process.exit(1);
  }

  // Rank the iOS runtimes newest first by their version in the identifier
  const devices = JSON.parse(input).devices;
  const version = function (runtime) {

    // Read the version from the identifier
    const match = runtime.match(/iOS-(\d+)-(\d+)/);

    // Return the version as one number, or a negative one for another system
    return match ? Number(match[1]) * 1000 + Number(match[2]) : -1;
  };
  const runtimes = Object.keys(devices).filter(function (runtime) {
    // Keep only the iOS runtimes
    return version(runtime) >= 0;
  }).sort(function (a, b) {
    // Put the newest runtime first
    return version(b) - version(a);
  });

  // Take the first available device of the requested kind
  const kind = process.argv[2] === 'ipad' ? 'iPad Pro 11-inch' : 'iPhone';

  // Look in each runtime
  for (const runtime of runtimes) {
    const phone = devices[runtime].find(function (device) {
      // Return true for an available device of the kind
      return device.isAvailable !== false && device.name.indexOf(kind) === 0;
    });

    // Take the first device that fits
    if (phone) {
      // Print the id of the device
      process.stderr.write('pick-simulator: ' + phone.name + ' (' + runtime + ')\n');
      process.stdout.write(phone.udid + '\n');

      // End with the first device
      return;
    }
  }

  // Stop when no device fits
  process.stderr.write(process.argv[2] === 'ipad'
    ? 'pick-simulator: no iPad Pro 11-inch simulator (the web references walk its 834/1210 room)\n'
    : 'pick-simulator: no available ' + kind + ' simulator\n');
  process.exit(1);

});

// Marks node_modules as ignored by macOS File Provider sync (OneDrive, Dropbox,
// iCloud). The repository lives in OneDrive, and node_modules holds ~100k files
// that should never be uploaded. No-op on other platforms.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (process.platform === 'darwin' && existsSync('node_modules')) {
  try {
    execFileSync('xattr', ['-w', 'com.apple.fileprovider.ignore#P', '1', 'node_modules']);
  } catch {
    // Not fatal: the attribute only matters inside a File Provider folder.
  }
}

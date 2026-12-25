const { execFile: defaultExecFile } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { gvariantStringList, isGnomeWayland, readStringList } = require('../preferences/linux-shortcut-source.cjs');
const metadata = require('./gnome-extension/metadata.json');

const SOURCE = path.join(__dirname, 'gnome-extension');
const FILES = ['metadata.json', 'extension.js'];
const SHELL_SCHEMA = 'org.gnome.shell';
const EXTENSIONS = 'org.gnome.Shell.Extensions';

/**
 * Linux has no content protection. On GNOME, a bundled Shell extension leaves the camera preview and
 * the teleprompter out of recordings instead. States: `unsupported`, `available` (can be installed or
 * updated), `restart-required` (GNOME only loads new extension files at login) and `active`.
 */
function createCaptureHiding({
  platform = process.platform,
  env = process.env,
  execFile = defaultExecFile,
  dataHome = env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'),
} = {}) {
  const target = path.join(dataHome, 'gnome-shell/extensions', metadata.uuid);
  let state = 'unsupported';

  const run = (command, args) =>
    new Promise((resolve, reject) => {
      execFile(command, args, { encoding: 'utf8' }, (error, stdout) => (error ? reject(error) : resolve(stdout)));
    });
  const callShell = (method, ...args) =>
    run('gdbus', [
      'call',
      '--session',
      '--dest',
      EXTENSIONS,
      '--object-path',
      '/org/gnome/Shell/Extensions',
      '--method',
      method,
      ...args,
    ]);
  const readList = async (key) => readStringList(await run('gsettings', ['get', SHELL_SCHEMA, key]));
  const writeList = (key, values) => run('gsettings', ['set', SHELL_SCHEMA, key, gvariantStringList(values)]);

  const isInstalled = async () => {
    const contents = (root) => Promise.all(FILES.map((file) => fs.readFile(path.join(root, file), 'utf8')));
    try {
      const [bundled, installed] = await Promise.all([contents(SOURCE), contents(target)]);
      return bundled.every((content, index) => content === installed[index]);
    } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  };

  const detect = async () => {
    if (!isGnomeWayland(platform, env)) return 'unsupported';
    const version = await callShell('org.freedesktop.DBus.Properties.Get', EXTENSIONS, 'ShellVersion');
    if (!metadata['shell-version'].includes(/\d+/.exec(version)?.[0])) return 'unsupported';
    if ((await run('gsettings', ['get', SHELL_SCHEMA, 'disable-user-extensions'])).trim() === 'true')
      return 'unsupported';
    // GNOME reports the version it loaded at login, which can be older than the installed files.
    const info = await callShell(`${EXTENSIONS}.GetExtensionInfo`, metadata.uuid);
    if (info.includes("'state': <1.0>") && info.includes(`'version': <${metadata.version}.0>`)) return 'active';
    const enabled = (await readList('enabled-extensions')).includes(metadata.uuid);
    return enabled && (await isInstalled()) ? 'restart-required' : 'available';
  };
  const refresh = async () => {
    try {
      state = await detect();
    } catch (error) {
      state = 'unsupported'; // An unreadable state must not leave the script exposed inside a region.
      throw error;
    }
    return state;
  };

  const enable = async () => {
    if ((await refresh()) !== 'available') return state;
    await fs.mkdir(target, { recursive: true });
    for (const file of FILES) await fs.writeFile(path.join(target, file), await fs.readFile(path.join(SOURCE, file)));
    const disabled = await readList('disabled-extensions');
    if (disabled.includes(metadata.uuid))
      await writeList(
        'disabled-extensions',
        disabled.filter((uuid) => uuid !== metadata.uuid),
      );
    const enabled = await readList('enabled-extensions');
    if (!enabled.includes(metadata.uuid)) await writeList('enabled-extensions', [...enabled, metadata.uuid]);
    return refresh();
  };

  return { refresh, enable, isActive: () => state === 'active' };
}

module.exports = { createCaptureHiding };

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createCaptureHiding } = require('../apps/desktop/electron/capture/capture-hiding.cjs');
const { uuid, version } = require('../apps/desktop/electron/capture/gnome-extension/metadata.json');

const gnome = { XDG_CURRENT_DESKTOP: 'ubuntu:GNOME', WAYLAND_DISPLAY: 'wayland-0' };

function gnomeFixture(t, { shellVersion = '50.1', settings = {}, env = gnome } = {}) {
  const dataHome = fs.mkdtempSync(path.join(os.tmpdir(), 'beam-capture-hiding-'));
  t.after(() => fs.rmSync(dataHome, { recursive: true, force: true }));
  const shell = { version: shellVersion, state: null, loadedVersion: version, error: null };
  const values = {
    'enabled-extensions': "['other@test']",
    'disabled-extensions': '@as []',
    'disable-user-extensions': 'false\n',
    ...settings,
  };
  const commands = [];
  const execFile = (command, args, _options, callback) => {
    commands.push([command, ...args]);
    if (shell.error) return callback(shell.error);
    if (command === 'gsettings' && args[0] === 'set') {
      values[args[2]] = args[3];
      return callback(null, '');
    }
    if (command === 'gsettings') return callback(null, values[args[2]]);
    if (args.includes('ShellVersion')) return callback(null, `(<'${shell.version}'>,)\n`);
    return callback(
      null,
      shell.state ? `({'version': <${shell.loadedVersion}.0>, 'state': <${shell.state}.0>},)\n` : '(@a{sv} {},)\n',
    );
  };
  const hiding = createCaptureHiding({ platform: 'linux', env, execFile, dataHome });
  return { hiding, shell, values, commands, root: path.join(dataHome, 'gnome-shell/extensions', uuid) };
}

test('leaves other desktops alone without running any command', async (t) => {
  const { hiding, commands } = gnomeFixture(t, { env: { XDG_CURRENT_DESKTOP: 'KDE', WAYLAND_DISPLAY: 'wayland-0' } });
  assert.equal(await hiding.refresh(), 'unsupported');
  assert.equal(await hiding.enable(), 'unsupported');
  assert.deepEqual(commands, []);
});

test('does not install on a GNOME version the extension does not support', async (t) => {
  const { hiding, root } = gnomeFixture(t, { shellVersion: '49.2' });
  assert.equal(await hiding.enable(), 'unsupported');
  assert.equal(fs.existsSync(root), false);
});

test('installs the extension, then reports active only once GNOME runs it', async (t) => {
  const { hiding, shell, values, root } = gnomeFixture(t);
  assert.equal(await hiding.refresh(), 'available');
  assert.equal(await hiding.enable(), 'restart-required');
  assert.equal(hiding.isActive(), false);
  assert.deepEqual(fs.readdirSync(root).sort(), ['extension.js', 'metadata.json']);
  assert.equal(values['enabled-extensions'], `['other@test', '${uuid}']`);

  shell.state = 1;
  assert.equal(await hiding.refresh(), 'active');
  assert.equal(hiding.isActive(), true);
});

test('turns the extension back on after the user disabled it', async (t) => {
  const { hiding, values } = gnomeFixture(t, {
    settings: { 'disabled-extensions': `['kept@test', '${uuid}']` },
  });
  await hiding.enable();
  assert.equal(values['disabled-extensions'], "['kept@test']");
});

test('offers an update when the installed files differ from the bundled ones', async (t) => {
  const { hiding, root } = gnomeFixture(t);
  await hiding.enable();
  fs.writeFileSync(path.join(root, 'extension.js'), 'old');
  assert.equal(await hiding.refresh(), 'available');
  assert.equal(await hiding.enable(), 'restart-required');
});

test('asks for a new login while GNOME still runs an older version of the extension', async (t) => {
  const { hiding, shell } = gnomeFixture(t);
  shell.state = 1;
  shell.loadedVersion = version - 1;
  assert.equal(await hiding.refresh(), 'available');
  assert.equal(await hiding.enable(), 'restart-required');
  shell.loadedVersion = version;
  assert.equal(await hiding.refresh(), 'active');
});

test('does not offer the extension while the user has all extensions turned off', async (t) => {
  const { hiding } = gnomeFixture(t, { settings: { 'disable-user-extensions': 'true\n' } });
  assert.equal(await hiding.enable(), 'unsupported');
});

test('stops reporting active and surfaces the error when GNOME cannot be reached', async (t) => {
  const { hiding, shell } = gnomeFixture(t);
  shell.state = 1;
  await hiding.refresh();
  shell.error = new Error('no session bus');
  await assert.rejects(hiding.refresh(), /no session bus/);
  assert.equal(hiding.isActive(), false);
});

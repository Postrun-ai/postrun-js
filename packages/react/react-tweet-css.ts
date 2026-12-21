import { readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Options } from 'tsup';

type EsbuildPlugin = NonNullable<Options['esbuildPlugins']>[number];
type PluginBuild = Parameters<EsbuildPlugin['setup']>[0];

// react-tweet styles itself with CSS-module imports, which a host bundler turns into
// document stylesheets that never reach a shadow root. So react-tweet is bundled with
// esbuild's own CSS-module class names, and the same CSS ships as a string the X
// preview renders inside its root.
const THEME_DIR = dirname(createRequire(import.meta.url).resolve('react-tweet/theme.css'));
const GENERATED = fileURLToPath(new URL('src/preview/x/react-tweet-css.ts', import.meta.url));
const NAMESPACE = 'react-tweet-css';
// tsup's own CSS loader claims every path ending in `.css`, whatever its namespace.
const SUFFIX = '?class-names';

export const reactTweetClassNames: EsbuildPlugin = {
  name: 'react-tweet-class-names',
  setup(build) {
    build.onResolve({ filter: /\.css$/ }, ({ path, importer, resolveDir }) =>
      importer.startsWith(THEME_DIR)
        ? { path: join(resolveDir, path) + SUFFIX, namespace: NAMESPACE }
        : undefined,
    );
    build.onLoad({ filter: /.*/, namespace: NAMESPACE }, async ({ path }) => {
      const file = path.slice(0, -SUFFIX.length);
      return {
        contents: file.endsWith('.module.css') ? await classNames(build, file) : '',
        loader: 'js',
      };
    });
  },
};

export const writeReactTweetCss: EsbuildPlugin = {
  name: 'write-react-tweet-css',
  setup(build) {
    build.onStart(async () => {
      const css = await stylesheet(build, await cssFiles(THEME_DIR));
      await writeFile(
        GENERATED,
        `export const REACT_TWEET_CSS = ${JSON.stringify(css.replace(/^\/\*.*\*\/\n/gm, ''))};\n`,
      );
    });
  },
};

function classNames(build: PluginBuild, file: string) {
  return bundle(build, `export { default } from ${JSON.stringify(file)};`, 'js');
}

function stylesheet(build: PluginBuild, files: readonly string[]) {
  return bundle(build, files.map((file) => `import ${JSON.stringify(file)};`).join('\n'), 'css');
}

async function bundle(build: PluginBuild, contents: string, output: 'js' | 'css') {
  const { outputFiles } = await build.esbuild.build({
    stdin: { contents, resolveDir: THEME_DIR },
    bundle: true,
    write: false,
    format: 'esm',
    outdir: 'out',
    logLevel: 'silent',
  });
  const text = outputFiles.find((file) => file.path.endsWith(`.${output}`))?.text;
  if (text === undefined) {
    throw new Error(`esbuild produced no ${output} for react-tweet's CSS`);
  }
  return text;
}

async function cssFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true });
  return entries
    .filter((entry) => entry.endsWith('.css'))
    .sort((a, b) => Number(b === 'theme.css') - Number(a === 'theme.css') || a.localeCompare(b))
    .map((entry) => join(dir, entry));
}

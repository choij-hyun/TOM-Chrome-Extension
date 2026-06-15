const esbuild = require('esbuild');
const path = require('path');

const isWatch = process.argv.includes('--watch');

const BUILD_DIR = path.join(__dirname, 'build');

const buildOptions = [
  {
    entryPoints: [path.join(__dirname, 'src', 'content.js')],
    bundle: true,
    outfile: path.join(BUILD_DIR, 'content', 'content.js'),
    format: 'iife',
    platform: 'browser',
    minify: false,
    sourcemap: true,
  },
  {
    entryPoints: [path.join(__dirname, 'src', 'injected.js')],
    bundle: true,
    outfile: path.join(BUILD_DIR, 'injected', 'injected.js'),
    format: 'iife',
    platform: 'browser',
    minify: false,
  },
  {
    entryPoints: [path.join(__dirname, 'src', 'books-content.js')],
    bundle: true,
    outfile: path.join(BUILD_DIR, 'books', 'books-content.js'),
    format: 'iife',
    platform: 'browser',
    minify: false,
    sourcemap: true,
  },
  // {
  //   entryPoints: [path.join(__dirname, 'src', 'books-injected.js')],
  //   bundle: true,
  //   outfile: path.join(BUILD_DIR, 'books', 'books-injected.js'),
  //   format: 'iife',
  //   platform: 'browser',
  //   minify: false,
  // },
];

async function build() {
  if (isWatch) {
    const ctxs = await Promise.all(buildOptions.map((opts) => esbuild.context(opts)));
    await Promise.all(ctxs.map((ctx) => ctx.watch()));
    console.log('✓ 감시 모드 시작');
  } else {
    for (const opts of buildOptions) await esbuild.build(opts);
    console.log('✓ 전체 빌드 완료');
  }
}

build().catch((err) => {
  console.error('빌드 실패:', err);
  process.exit(1);
});

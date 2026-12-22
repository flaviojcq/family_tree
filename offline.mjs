import { readFileSync, writeFileSync } from 'node:fs'
const read = (name) => readFileSync('dist/racines/browser/' + name, 'utf8')
const html = read('index.html')
  .replace(
    /<link rel="stylesheet".*?<\/noscript>/,
    () => '<style>' + read('styles.css') + '</style>',
  )
  .replace(
    '<script src="main.js" type="module"></script>',
    () =>
      '<script type="module">' + read('main.js').replaceAll('</script', '<\\/script') + '</script>',
  )
if (
  html.includes('src="main.js"') ||
  html.includes('href="styles.css"') ||
  !html.includes('<app-root')
)
  throw Error('Compilation autonome incomplète')
writeFileSync('dist/Racines.html', html)

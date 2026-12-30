import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

// Minimal DOM stubs so setLanguage() and translateDom() can run in Node.
class FakeText {
  constructor(data) {
    this.data = data
    this.parentElement = { closest: () => null }
  }
}

globalThis.Text = FakeText
globalThis.Element = class {}
globalThis.localStorage = {
  store: new Map(),
  getItem(k) { return this.store.has(k) ? this.store.get(k) : null },
  setItem(k, v) { this.store.set(k, String(v)) },
}
globalThis.document = {
  documentElement: {},
  body: null,
  createTreeWalker() { return { nextNode: () => null } },
}
if (!globalThis.navigator.languages) {
  Object.defineProperty(globalThis.navigator, 'languages', { value: ['zh-CN'], configurable: true })
}

const server = await createServer({
  root: process.cwd(),
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, watch: null },
})
after(async () => {
  await server.close()
})

const i18n = await server.ssrLoadModule('/src/i18n.ts')
await i18n.setLanguage('zh-CN')

function translateTextNode(raw) {
  const node = new FakeText(raw)
  i18n.translateDom(node)
  return node.data
}

test('Simplified Chinese catalog translates newly localized UI strings', () => {
  assert.equal(translateTextNode('Total FPS Cap'), '总帧率上限')
  assert.equal(translateTextNode('Fast Startup'), '快速启动')
  assert.equal(translateTextNode('Ray Tracing'), '光线追踪')
  assert.equal(translateTextNode('Debug'), '调试')
  assert.equal(translateTextNode('Mod Manager'), '模组管理器')
  assert.equal(translateTextNode('Debug Variables'), '调试变量')
  assert.equal(translateTextNode('Native compatibility'), '原生兼容性')
  assert.equal(translateTextNode('No variable matches.'), '没有匹配的变量。')
  assert.equal(translateTextNode('Dark title bar'), '深色标题栏')
  assert.equal(translateTextNode('DLSS model'), 'DLSS 模型')
  assert.equal(translateTextNode('Color temperature'), '色温')
  assert.equal(translateTextNode('Keep screen on'), '保持屏幕常亮')
  assert.equal(translateTextNode('Skip start screen'), '跳过启动画面')
  assert.equal(i18n.t('Total FPS Cap'), '总帧率上限')
})

test('Pattern placeholders match empty optional plural suffixes', () => {
  assert.equal(translateTextNode('Imported 1 file from VK'), '已从 VK 导入 1 个文件')
  assert.equal(translateTextNode('Imported 5 files from VK'), '已从 VK 导入 5 个文件')
  assert.equal(translateTextNode('Imported 2 files from previous TEQUILA'), '已从旧版 TEQUILA 导入 2 个文件')
  assert.equal(translateTextNode('12 of 30 enabled'), '已启用 12 / 30')
  assert.equal(translateTextNode('3 to review'), '3 项待检查')
})

test('t() fills placeholders and switches back to English cleanly', async () => {
  assert.equal(i18n.t('Workers {0}', 8), '工作线程 8')
  assert.equal(i18n.t('Applies {0}.', i18n.t('Auto Subrender Workers')), '将应用：自动 Subrender Workers。')
  await i18n.setLanguage('en')
  assert.equal(i18n.t('Workers {0}', 8), 'Workers 8')
  assert.equal(translateTextNode('Total FPS Cap'), 'Total FPS Cap')
})

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const { outputText } = ts.transpileModule(fs.readFileSync(path.join(root, 'lib/shop-images.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
const mod = { exports: {} }
new Function('module', 'exports', outputText)(mod, mod.exports)
const { imageHasAlphaChannel, ownedShopImageKey, edgeTransparency, reviewShopImage, isShopImageSlot, shopImageTypes, SHOP_IMAGE_COLUMNS } = mod.exports

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
function chunk(type, data = []) {
  const length = data.length
  return [(length >>> 24) & 255, (length >>> 16) & 255, (length >>> 8) & 255, length & 255, ...Buffer.from(type), ...data, 0, 0, 0, 0]
}
function png(colorType, extraChunks = []) {
  const ihdr = [0, 0, 1, 0, 0, 0, 1, 0, 8, colorType, 0, 0, 0]
  return Uint8Array.from([...SIGNATURE, ...chunk('IHDR', ihdr), ...extraChunks.flat(), ...chunk('IDAT', [0]), ...chunk('IEND')])
}
function webp(fourcc, body) {
  const bytes = [...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP'), ...Buffer.from(fourcc), 10, 0, 0, 0, ...body]
  while (bytes.length < 32) bytes.push(0)
  return Uint8Array.from(bytes)
}

test('PNG alpha detection follows the colour type and tRNS chunk', () => {
  assert.equal(imageHasAlphaChannel(png(6)), true, 'RGBA')
  assert.equal(imageHasAlphaChannel(png(4)), true, 'grey + alpha')
  assert.equal(imageHasAlphaChannel(png(2)), false, 'RGB without tRNS')
  assert.equal(imageHasAlphaChannel(png(3)), false, 'palette without tRNS')
  assert.equal(imageHasAlphaChannel(png(3, [chunk('PLTE', [0, 0, 0]), chunk('tRNS', [0])])), true, 'palette with tRNS')
  assert.equal(imageHasAlphaChannel(png(2, [chunk('tEXt', [65, 0, 66]), chunk('tRNS', [0, 0, 0, 0, 0, 0])])), true, 'tRNS after other chunks')
})

test('WebP alpha detection reads VP8X and VP8L headers', () => {
  assert.equal(imageHasAlphaChannel(webp('VP8X', [0x10, 0, 0, 0])), true)
  assert.equal(imageHasAlphaChannel(webp('VP8X', [0x00, 0, 0, 0])), false)
  assert.equal(imageHasAlphaChannel(webp('VP8L', [0x2f, 0, 0, 0, 0x10])), true)
  assert.equal(imageHasAlphaChannel(webp('VP8L', [0x2f, 0, 0, 0, 0x00])), false)
  assert.equal(imageHasAlphaChannel(webp('VP8 ', [0, 0, 0, 0])), false, 'lossy WebP has no alpha')
})

test('JPEG, junk and truncated files never count as transparent', () => {
  assert.equal(imageHasAlphaChannel(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, ...new Array(40).fill(0)])), false)
  assert.equal(imageHasAlphaChannel(new Uint8Array(0)), false)
  assert.equal(imageHasAlphaChannel(png(6).slice(0, 20)), false)
})

test('the built-in hero images have alpha and the built-in photo does not', () => {
  const images = path.join(root, '../owner-website/public/images')
  if (!fs.existsSync(images)) return
  assert.equal(imageHasAlphaChannel(fs.readFileSync(path.join(images, 'hero-cup-transparent.png'))), true)
  assert.equal(imageHasAlphaChannel(fs.readFileSync(path.join(images, 'hero-iced-coffee.png'))), true)
  assert.equal(imageHasAlphaChannel(fs.readFileSync(path.join(images, 'hero-coffee-3d.jpg'))), false)
})

test('only this restaurant\'s own uploads are eligible for deletion', () => {
  const base = 'https://pub-abc.r2.dev'
  const id = '11111111-2222-3333-4444-555555555555'
  const file = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.png'
  assert.equal(ownedShopImageKey(`${base}/shop-images/${id}/${file}`, base, id), `shop-images/${id}/${file}`)
  assert.equal(ownedShopImageKey(`${base}/shop-images/${id}/${file}`, `${base}/`, id), `shop-images/${id}/${file}`, 'trailing slash on base')
  assert.equal(ownedShopImageKey(`${base}/shop-images/99999999-2222-3333-4444-555555555555/${file}`, base, id), null, 'another tenant')
  assert.equal(ownedShopImageKey(`${base}/menu-items/${file}`, base, id), null, 'menu photo')
  assert.equal(ownedShopImageKey(`https://evil.example/shop-images/${id}/${file}`, base, id), null, 'foreign host')
  assert.equal(ownedShopImageKey(`${base}.evil.example/shop-images/${id}/${file}`, base, id), null, 'look-alike host')
  assert.equal(ownedShopImageKey(`${base}/shop-images/${id}/../menu-items/${file}`, base, id), null, 'path traversal')
  assert.equal(ownedShopImageKey(`${base}/shop-images/${id}/sub/${file}`, base, id), null, 'nested path')
  assert.equal(ownedShopImageKey(null, base, id), null)
  assert.equal(ownedShopImageKey(`${base}/shop-images/${id}/${file}`, null, id), null, 'R2 not configured')
  assert.equal(ownedShopImageKey(`${base}/shop-images//${file}`, base, ''), null, 'missing restaurant')
})

test('slots map to the right columns and formats', () => {
  assert.deepEqual(SHOP_IMAGE_COLUMNS, ['public_hero_image_url', 'public_hero_second_image_url', 'public_story_image_url'])
  assert.equal(isShopImageSlot('hero'), true)
  assert.equal(isShopImageSlot('constructor'), false, 'prototype keys are not slots')
  assert.equal(isShopImageSlot('public_hero_image_url'), false)
  assert.deepEqual(shopImageTypes('hero'), ['image/png', 'image/webp'])
  assert.ok(shopImageTypes('story').includes('image/jpeg'))
})

test('edge transparency measures the border only', () => {
  const size = 10
  const rgba = (edgeAlpha, centreAlpha) => {
    const data = new Uint8ClampedArray(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const edge = x === 0 || y === 0 || x === size - 1 || y === size - 1
      data[(y * size + x) * 4 + 3] = edge ? edgeAlpha : centreAlpha
    }
    return data
  }
  assert.equal(edgeTransparency(rgba(0, 255), size, size), 1, 'cut-out drink')
  assert.equal(edgeTransparency(rgba(255, 255), size, size), 0, 'solid background')
  assert.equal(edgeTransparency(new Uint8ClampedArray(4), 1, 1), 1, '1 x 1 transparent pixel')
  assert.equal(edgeTransparency(new Uint8ClampedArray(4), 5, 5), 0, 'short buffer')
})

test('image review blocks what the server rejects and only warns otherwise', () => {
  const good = { type: 'image/png', size: 900_000, width: 1200, height: 1200, hasAlpha: true, edgeClear: 1 }
  const levels = (slot, facts) => Object.fromEntries(reviewShopImage(slot, facts).map(check => [check.id, check.level]))
  assert.deepEqual(levels('hero', good), { format: 'pass', size: 'pass', background: 'pass', resolution: 'pass', shape: 'pass' })
  assert.equal(levels('hero', { ...good, type: 'image/jpeg' }).format, 'fail')
  assert.equal(levels('hero', { ...good, hasAlpha: false }).background, 'fail')
  assert.equal(levels('hero', { ...good, edgeClear: 0.2 }).background, 'warn')
  assert.equal(levels('hero', { ...good, size: 4 * 1024 * 1024 }).size, 'fail')
  assert.equal(levels('hero', { ...good, width: 600, height: 600 }).resolution, 'warn')
  assert.equal(levels('hero', { ...good, width: 2000, height: 1000 }).shape, 'warn')
  const photo = { type: 'image/jpeg', size: 800_000, width: 1600, height: 1200, hasAlpha: false, edgeClear: 0 }
  assert.deepEqual(levels('story', photo), { format: 'pass', size: 'pass', resolution: 'pass', shape: 'pass' })
  assert.equal(levels('story', { ...photo, width: 900, height: 1600 }).shape, 'warn')
  assert.equal(levels('story', { ...photo, type: 'image/gif' }).format, 'fail')
})

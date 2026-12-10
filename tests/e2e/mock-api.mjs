/**
 * Fausse API DummyJSON pour les tests de bout en bout (Playwright).
 *
 * Pourquoi : le test doit être déterministe (mêmes produits, même stock) et ne
 * pas dépendre d'un service externe. Le rendu serveur de Nuxt appelle cette API
 * quand `NUXT_PUBLIC_API_BASE` pointe dessus ; le navigateur aussi, ce qui permet
 * à Playwright de la simuler davantage avec `page.route()` (ex. : panier du compte).
 *
 * Lancement : node tests/e2e/mock-api.mjs   (port 4010, ou MOCK_API_PORT)
 * Endpoints : /products, /products/search, /products/categories,
 * /products/category/:slug, /products/:id, /auth/login, /auth/me, /auth/refresh,
 * /carts/user/:id, /carts/add.
 */
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const PORT = Number(process.env.MOCK_API_PORT ?? 4010)

/** Jeu de 62 avis (tests/fixtures/reviews.json) : sert à la démonstration du produit 1. */
const manyReviews = JSON.parse(
  readFileSync(fileURLToPath(new URL('../fixtures/reviews.json', import.meta.url)), 'utf8'),
)

const fewReviews = [
  { rating: 5, comment: 'Très bon produit.', date: '2025-05-01T09:00:00.000Z', reviewerName: 'Alice Test', reviewerEmail: 'alice.test@x.dummyjson.com' },
  { rating: 4, comment: 'Bien, livraison rapide.', date: '2025-04-12T09:00:00.000Z', reviewerName: 'Bob Test', reviewerEmail: 'bob.test@x.dummyjson.com' },
  { rating: 2, comment: 'Décevant.', date: '2025-03-20T09:00:00.000Z', reviewerName: 'Carole Test', reviewerEmail: 'carole.test@x.dummyjson.com' },
]

function product(id, title, category, price, stock, extra = {}) {
  return {
    id,
    title,
    description: `${title} : description de démonstration pour les tests de bout en bout.`,
    category,
    price,
    discountPercentage: 7.5,
    rating: 4.2,
    stock,
    tags: [category],
    brand: category === 'groceries' ? undefined : 'ChampaBrand',
    sku: `SKU-${id}`,
    weight: 2,
    dimensions: { width: 10, height: 12, depth: 8 },
    warrantyInformation: '1 an de garantie',
    shippingInformation: 'Expédié sous 2 jours ouvrés',
    availabilityStatus: stock === 0 ? 'Out of Stock' : stock < 5 ? 'Low Stock' : 'In Stock',
    reviews: id === 1 ? manyReviews : fewReviews,
    returnPolicy: 'Retour sous 30 jours',
    minimumOrderQuantity: 1,
    meta: { createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-02T00:00:00.000Z', barcode: `000${id}`, qrCode: '' },
    images: [],
    thumbnail: '',
    ...extra,
  }
}

const PRODUCTS = [
  product(1, 'Mascara Test A', 'beauty', 9.99, 50),
  product(2, 'Palette Test B', 'beauty', 19.99, 40),
  product(3, 'Rouge à lèvres Test C', 'beauty', 12.99, 2),
  product(4, 'Parfum Test D', 'beauty', 39.0, 15),
  product(5, 'Pommes Test E', 'groceries', 15.0, 100),
  product(6, 'Riz Test F', 'groceries', 79.99, 30),
  product(7, 'Table de nuit Test G', 'furniture', 89.99, 8),
  product(8, 'Ordinateur Test H', 'laptops', 45.0, 12),
  product(9, 'Ordinateur Test I', 'laptops', 899.0, 0),
  product(10, 'Chaise Test J', 'furniture', 59.0, 20),
]

const CATEGORIES = [...new Set(PRODUCTS.map(item => item.category))].map(slug => ({
  slug,
  name: slug[0].toUpperCase() + slug.slice(1),
  url: `http://mock/products/category/${slug}`,
}))

const USER = {
  id: 1,
  username: 'emilys',
  email: 'emily.johnson@x.dummyjson.com',
  firstName: 'Emily',
  lastName: 'Johnson',
  gender: 'female',
  image: '',
  phone: '+81 965-431-3024',
  address: { address: '626 Main Street', city: 'Phoenix', state: 'Mississippi', postalCode: '29112', country: 'United States' },
}

function pick(item, select) {
  if (!select) {
    return item
  }
  const fields = new Set(['id', ...select.split(',')])
  return Object.fromEntries(Object.entries(item).filter(([key]) => fields.has(key)))
}

function listResponse(items, url) {
  const select = url.searchParams.get('select')
  const sortBy = url.searchParams.get('sortBy')
  const order = url.searchParams.get('order') === 'desc' ? -1 : 1
  let list = [...items]
  if (sortBy) {
    list.sort((a, b) => (a[sortBy] > b[sortBy] ? order : a[sortBy] < b[sortBy] ? -order : 0))
  }
  const skip = Number(url.searchParams.get('skip') ?? 0)
  const limit = Number(url.searchParams.get('limit') ?? 30)
  const page = limit === 0 ? list.slice(skip) : list.slice(skip, skip + limit)
  return { products: page.map(item => pick(item, select)), total: list.length, skip, limit }
}

function readBody(request) {
  return new Promise((resolve) => {
    let raw = ''
    request.on('data', (chunk) => { raw += chunk })
    request.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {})
      }
      catch {
        resolve({})
      }
    })
  })
}

function cartFrom(products, userId) {
  const lines = products.map(({ id, quantity }) => {
    const found = PRODUCTS.find(item => item.id === id)
    return found
      ? { id, title: found.title, price: found.price, quantity, total: found.price * quantity, discountPercentage: 0, discountedTotal: found.price * quantity, thumbnail: found.thumbnail }
      : null
  }).filter(Boolean)
  const total = lines.reduce((sum, line) => sum + line.total, 0)
  return { id: 51, products: lines, total, discountedTotal: total, userId, totalProducts: lines.length, totalQuantity: lines.reduce((sum, line) => sum + line.quantity, 0) }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? `localhost:${PORT}`}`)
  const send = (status, body) => {
    response.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, content-type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    })
    response.end(JSON.stringify(body))
  }

  if (request.method === 'OPTIONS') {
    return send(204, {})
  }

  const path = url.pathname.replace(/\/+$/, '')
  const imageMatch = path.match(/^\/img\/(\d+)\.svg$/)
  if (imageMatch) {
    response.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Access-Control-Allow-Origin': '*' })
    return response.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#c7d2fe"/><text x="50" y="58" font-size="30" text-anchor="middle" fill="#312e81">${imageMatch[1]}</text></svg>`)
  }

  // Les images pointent vers ce serveur (aucune ressource externe).
  const withImages = PRODUCTS.map(item => ({
    ...item,
    thumbnail: `http://${request.headers.host}/img/${item.id}.svg`,
    images: [`http://${request.headers.host}/img/${item.id}.svg`],
  }))

  if (request.method === 'GET' && path === '/products') {
    return send(200, listResponse(withImages, url))
  }
  if (request.method === 'GET' && path === '/products/categories') {
    return send(200, CATEGORIES)
  }
  if (request.method === 'GET' && path === '/products/search') {
    const query = (url.searchParams.get('q') ?? '').toLowerCase()
    return send(200, listResponse(withImages.filter(item => item.title.toLowerCase().includes(query)), url))
  }
  const categoryMatch = path.match(/^\/products\/category\/([^/]+)$/)
  if (request.method === 'GET' && categoryMatch) {
    return send(200, listResponse(withImages.filter(item => item.category === decodeURIComponent(categoryMatch[1])), url))
  }
  const productMatch = path.match(/^\/products\/(\d+)$/)
  if (request.method === 'GET' && productMatch) {
    const found = withImages.find(item => item.id === Number(productMatch[1]))
    return found ? send(200, pick(found, url.searchParams.get('select'))) : send(404, { message: `Product with id '${productMatch[1]}' not found` })
  }

  if (request.method === 'POST' && path === '/auth/login') {
    const body = await readBody(request)
    if (body.username === 'emilys' && body.password === 'emilyspass') {
      return send(200, { ...USER, accessToken: `access-${Date.now()}`, refreshToken: `refresh-${Date.now()}` })
    }
    return send(400, { message: 'Invalid credentials' })
  }
  if (request.method === 'GET' && path === '/auth/me') {
    return (request.headers.authorization ?? '').startsWith('Bearer access-')
      ? send(200, USER)
      : send(401, { message: 'Invalid/Expired Token!' })
  }
  if (request.method === 'POST' && path === '/auth/refresh') {
    return send(200, { accessToken: `access-${Date.now()}`, refreshToken: `refresh-${Date.now()}` })
  }

  if (request.method === 'GET' && /^\/carts\/user\/\d+$/.test(path)) {
    return send(200, { carts: [], total: 0, skip: 0, limit: 0 })
  }
  if (request.method === 'POST' && path === '/carts/add') {
    const body = await readBody(request)
    return send(201, cartFrom(Array.isArray(body.products) ? body.products : [], body.userId ?? 0))
  }

  return send(404, { message: 'Not found' })
})

server.listen(PORT, () => {
  console.log(`Mock DummyJSON : http://localhost:${PORT}`)
})

import { expect, test } from "@playwright/test";

test("la home expone JSON-LD y canonical", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  const ld = page.locator('script[type="application/ld+json"]').first();
  await expect(ld).toBeAttached();
});

test("el sitemap incluye el catálogo de libros", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  const xml = await response.text();
  expect(xml).toContain("/libros");
  expect(xml).not.toContain("/details-product");
  expect(xml).toContain("/documentos");
});

test("las rutas viejas de libros redirigen a /libros", async ({ request }) => {
  const response = await request.get("/details-product", { maxRedirects: 0 });
  expect([301, 308]).toContain(response.status());
  expect(response.headers()["location"]).toContain("/libros");
});

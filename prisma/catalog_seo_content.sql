-- Kategori ve ürün SEO verisi. Var olan açıklamalar ve özel meta başlıklar korunur.

INSERT INTO "Category" AS category
  ("name", "slug", "isActive", "isFeatured", "displayOrder", "heading", "metaTitle", "metaDescription", "description", "updatedAt")
VALUES
  ('Tişört', 'tisort', true, false, 2, 'Erkek Oversize Tişört', 'Erkek Oversize Tişört Modelleri',
   'Erkek oversize tişört modellerini renk ve beden seçenekleriyle incele. Siyah, beyaz ve lacivert tişörtleri baggy pantolonla kombinle.',
   'Erkek oversize tişört modelleri arasından günlük kombinlerine uygun rengi ve kalıbı seç. Siyah, beyaz ve lacivert tişörtleri baggy kumaş pantolonla ya da eşofman altıyla giyebilirsin. Ürün sayfasında her rengin beden ve stok bilgisi yer alır.', NOW()),
  ('Gömlek', 'gomlek', true, false, 3, 'Erkek Gömlek Modelleri', 'Erkek Gömlek Modelleri',
   'Erkek gömlek modellerini renk ve beden seçenekleriyle keşfet. Düz renkli ve desenli gömlekleri günlük kombinlerine ekle.',
   'Erkek gömlek koleksiyonunda düz renkli ve desenli modelleri bir arada bulabilirsin. Düğmeli bir gömleği kumaş pantolonla giyebilir, daha rahat bir kombin için bir tişörtün üzerine açık bırakabilirsin. Ürün sayfalarından renk ve beden durumuna bakabilirsin.', NOW()),
  ('Müslin Gömlek', 'muslin-gomlek', true, false, 4, 'Erkek Müslin Gömlek', 'Erkek Müslin Gömlek Modelleri',
   'Erkek müslin gömlek koleksiyonunda çizgili ve desenli modelleri renk ve beden seçenekleriyle incele.',
   'Erkek müslin gömlek koleksiyonunda çizgili ve desenli modelleri incele. Çizgili bir gömleği düz renk kumaş pantolonla kombinleyebilir, desenli bir modeli sade bir tişörtün üzerine giyebilirsin. Renk ve beden seçeneklerini ürün sayfalarında görebilirsin.', NOW())
ON CONFLICT ("slug") DO UPDATE
SET "isActive" = true,
    "heading" = COALESCE(NULLIF(btrim(category."heading"), ''), EXCLUDED."heading"),
    "metaTitle" = COALESCE(NULLIF(btrim(category."metaTitle"), ''), EXCLUDED."metaTitle"),
    "metaDescription" = COALESCE(NULLIF(btrim(category."metaDescription"), ''), EXCLUDED."metaDescription"),
    "description" = COALESCE(NULLIF(btrim(category."description"), ''), EXCLUDED."description"),
    "updatedAt" = NOW()
WHERE NOT category."isActive"
   OR NULLIF(btrim(category."heading"), '') IS NULL
   OR NULLIF(btrim(category."metaTitle"), '') IS NULL
   OR NULLIF(btrim(category."metaDescription"), '') IS NULL
   OR NULLIF(btrim(category."description"), '') IS NULL;

UPDATE "Product" AS product
SET "category" = category."name", "updatedAt" = NOW()
FROM (VALUES ('TİŞÖRT', 'tisort'), ('Gömlek', 'gomlek'), ('MÜSLİM KETEN', 'muslin-gomlek'))
  AS existing("name", "slug")
JOIN "Category" AS category ON category."slug" = existing."slug"
WHERE product."category" = existing."name"
  AND product."category" <> category."name";

UPDATE "Product"
SET "name" = REPLACE("name", 'MÜSLİM KETEN', 'MÜSLİN'), "updatedAt" = NOW()
WHERE "category" = (SELECT "name" FROM "Category" WHERE "slug" = 'muslin-gomlek')
  AND "name" LIKE '%MÜSLİM KETEN%';

UPDATE "Category" AS category
SET "heading" = COALESCE(NULLIF(btrim(category."heading"), ''), content."heading"),
    "metaTitle" = COALESCE(NULLIF(btrim(category."metaTitle"), ''), content."title"),
    "metaDescription" = COALESCE(NULLIF(btrim(category."metaDescription"), ''), content."description"),
    "description" = COALESCE(NULLIF(btrim(category."description"), ''), content."description"),
    "updatedAt" = NOW()
FROM (VALUES
  ('hirka', 'Erkek Hırka', 'Erkek Hırka Modelleri',
   'Erkek hırka modellerini renk ve beden seçenekleriyle incele. Tişört veya gömlek üzerine giyerek günlük kombinini tamamla.'),
  ('pelus', 'Erkek Peluş Ceket', 'Erkek Peluş Ceket Modelleri',
   'Erkek peluş ceket modellerini renk ve beden seçenekleriyle incele. Peluş ceketini düz renk tişört ve rahat kesim pantolonla kombinle.'),
  ('kazak', 'Erkek Kazak', 'Erkek Kazak Modelleri',
   'Erkek kazak modellerini keşfet. Ürün sayfalarından renk ve beden seçeneklerini karşılaştır, kazağını kumaş pantolon veya jean ile kombinle.')
) AS content("slug", "heading", "title", "description")
WHERE category."slug" = content."slug"
  AND (NULLIF(btrim(category."heading"), '') IS NULL
    OR NULLIF(btrim(category."metaTitle"), '') IS NULL
    OR NULLIF(btrim(category."metaDescription"), '') IS NULL
    OR NULLIF(btrim(category."description"), '') IS NULL);

UPDATE "Product" AS product
SET "description" = content."description", "updatedAt" = NOW()
FROM (VALUES
  ('baggy-kumas-krem-pantolon', 'Açık renk baggy kumaş pantolon. Geniş kesimi beyaz tişört ve koyu renk bir gömlekle tamamlayabilirsin. Beden seçenekleri ürün sayfasında listelenir.'),
  ('kumas-baggy-pantolon-beyaz', 'Beyaz erkek baggy kumaş pantolon. Geniş kesimi kontrast renkli bir tişörtle ya da açık tonlu bir gömlekle kombinleyebilirsin.'),
  ('kumas-baggy-pantolon-siyah', 'Siyah erkek baggy kumaş pantolon. Bol kesimi oversize tişört ve sneaker ile günlük bir kombine uyarlanabilir.'),
  ('lacivert-baggy-kumas-pantolon-2', 'RETRO1 model lacivert erkek baggy kumaş pantolon. Geniş kesimi açık renk tişört ya da gömlekle kombinleyebilirsin. Beden durumunu ürün sayfasında incele.'),
  ('oversize-tisort-beyaz', 'Beyaz erkek oversize tişört. Bol kesimi jean veya siyah baggy kumaş pantolonla giyebilir, açık bir gömleğin altında kullanabilirsin.'),
  ('oversize-tisort-kahverengi', 'Kahverengi erkek oversize tişört. Toprak tonunu krem baggy pantolon veya düz renk eşofman altıyla tamamlayabilirsin.'),
  ('oversize-tisort-lacivert', 'Lacivert erkek oversize tişört. Bol kesimi bej kumaş pantolonla veya jean ile günlük kombinlerine ekleyebilirsin.'),
  ('oversize-tisort-siyah', 'Siyah erkek oversize tişört. Bol kesimi baggy kumaş pantolon ve sneaker ile kombinleyebilir, serin havalarda gömlek veya ceket altında giyebilirsin.'),
  ('rtr-cizgili-muslim-keten-gomlek-bordo', 'Bordo çizgili erkek müslin gömlek. Çizgili deseni düz renk pantolonla tamamlayabilir, gömleği sade bir tişörtün üzerinde açık giyebilirsin.')
) AS content("slug", "description")
WHERE product."slug" = content."slug"
  AND NULLIF(btrim(product."description"), '') IS NULL;

UPDATE "Product" AS product
SET "name" = CASE
      WHEN product."name" = 'LACİVERT BAGGY KUMAŞ PANTOLON' THEN content."title"
      ELSE product."name"
    END,
    "metaTitle" = COALESCE(NULLIF(btrim(product."metaTitle"), ''), content."title"),
    "updatedAt" = NOW()
FROM (VALUES
  ('lacivert-baggy-kumas-pantolon', 'Erkek Lacivert Pileli Baggy Kumaş Pantolon'),
  ('lacivert-baggy-kumas-pantolon-2', 'Erkek Lacivert Baggy Kumaş Pantolon RETRO1')
) AS content("slug", "title")
WHERE product."slug" = content."slug"
  AND (product."name" = 'LACİVERT BAGGY KUMAŞ PANTOLON'
    OR NULLIF(btrim(product."metaTitle"), '') IS NULL);

UPDATE "Product"
SET "name" = 'Erkek Oversize Tişört', "updatedAt" = NOW()
WHERE "slug" IN ('oversize-tisort-beyaz', 'oversize-tisort-kahverengi', 'oversize-tisort-lacivert', 'oversize-tisort-siyah')
  AND btrim("name") IN ('OVERSIZE TİŞÖRT', 'OVERSIZE TİŞORT');

UPDATE "HomepageSettings"
SET "heroTitle" = 'Modern Erkek Giyim', "updatedAt" = NOW()
WHERE "isActive" AND btrim("heroTitle") IN ('BedirKahveci Styling', 'Bedir Kahveci Styling');

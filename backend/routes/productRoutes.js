import express from "express";
import multer from "multer";
import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import { createWorker } from "tesseract.js";

const prisma = new PrismaClient();
const router = express.Router();

// 📦 Config multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync("uploads", { recursive: true });
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

const parsePrice = (value) => {
  const numeric = Number(String(value).replace(/[^\d]/g, ""));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
};

const extractPriceFromText = (text) => {
  if (!text) return null;
  // Acepta variaciones OCR comunes: $, S, § antes del monto.
  const match = text.match(/[$S§]?\s?(\d{3,6})\b/i);
  if (!match) return null;
  return parsePrice(match[1]);
};

const normalizeTitle = (line) =>
  line
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const DISH_HINTS = [
  "ensalada",
  "pizza",
  "tarta",
  "pan",
  "roll",
  "lasagna",
  "costeleta",
  "hamburguesa",
  "milanesa",
  "empanada",
  "sandwich",
  "lenteja",
  "remolacha",
  "cesar",
];

const INGREDIENT_HINTS = [
  "queso",
  "tomate",
  "cebolla",
  "aceitunas",
  "pepino",
  "perejil",
  "repollo",
  "ricota",
  "crutones",
  "salsa",
  "pollo",
  "garbanzo",
  "choclo",
];

const titleCandidateScore = (line) => {
  const clean = normalizeTitle(line);
  if (!clean) return -1000;
  const words = clean.split(" ").filter(Boolean);
  if (words.length < 2 || words.length > 6) return -1000;

  const lower = clean.toLowerCase();
  let score = 0;
  if (DISH_HINTS.some((hint) => lower.includes(hint))) score += 5;
  if (INGREDIENT_HINTS.some((hint) => lower.includes(hint))) score -= 4;
  if (/^[A-ZÁÉÍÓÚÑ]/.test(clean)) score += 2;
  score += words.filter((w) => /^[A-ZÁÉÍÓÚÑ]/.test(w)).length * 0.6;
  score -= words.length * 0.2;
  return score;
};

const isLikelyTitle = (line) => {
  const cleaned = line.trim();
  if (!cleaned) return false;
  if (cleaned.includes(",")) return false;
  if (/\$/.test(cleaned)) return false;
  if (/\d/.test(cleaned)) return false;
  if (cleaned.length < 4 || cleaned.length > 40) return false;
  if (/(frescas|deliciosas|ensaladas)/i.test(cleaned) && cleaned.split(" ").length > 3) return false;
  if (!/^[\p{L}\s]+$/u.test(cleaned)) return false;
  return titleCandidateScore(cleaned) >= 1.5;
};

const buildLinesFromWords = (words = []) => {
  const grouped = new Map();

  for (const word of words) {
    if (!word?.text || !word?.bbox) continue;
    if (typeof word.confidence === "number" && word.confidence < 35) continue;
    const key = `${word.block_num || 0}-${word.par_num || 0}-${word.line_num || 0}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(word);
  }

  const lines = [];
  for (const lineWords of grouped.values()) {
    lineWords.sort((a, b) => (a.bbox.x0 || 0) - (b.bbox.x0 || 0));
    const text = lineWords.map((w) => w.text).join(" ").trim();
    if (!text) continue;

    const x0 = Math.min(...lineWords.map((w) => w.bbox.x0 || 0));
    const y0 = Math.min(...lineWords.map((w) => w.bbox.y0 || 0));
    const x1 = Math.max(...lineWords.map((w) => w.bbox.x1 || 0));
    const y1 = Math.max(...lineWords.map((w) => w.bbox.y1 || 0));

    lines.push({ text, x0, y0, x1, y1 });
  }

  lines.sort((a, b) => (a.y0 - b.y0) || (a.x0 - b.x0));
  return lines;
};

const buildProductsFromFlyerOCR = (ocrData) => {
  const lines = buildLinesFromWords(ocrData?.words || []);
  const priceLines = lines
    .map((line) => {
      const price = extractPriceFromText(line.text);
      if (!price) return null;
      return { ...line, price };
    })
    .filter(Boolean);

  const parsed = [];
  const seenNames = new Set();
  const usedTitleLineIds = new Set();

  for (const priceLine of priceLines) {
    const priceCenterX = (priceLine.x0 + priceLine.x1) / 2;
    let bestTitle = null;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let i = 0; i < lines.length; i += 1) {
      const candidate = lines[i];
      const id = `${candidate.x0}-${candidate.y0}-${candidate.x1}-${candidate.y1}`;
      if (usedTitleLineIds.has(id)) continue;
      if (!isLikelyTitle(candidate.text)) continue;

      const isAbove = candidate.y1 <= priceLine.y0;
      if (!isAbove) continue;

      const verticalDistance = priceLine.y0 - candidate.y1;
      if (verticalDistance < 2 || verticalDistance > 180) continue;

      const candidateCenterX = (candidate.x0 + candidate.x1) / 2;
      const horizontalDistance = Math.abs(candidateCenterX - priceCenterX);
      if (horizontalDistance > 220) continue;

      const titleScore = titleCandidateScore(candidate.text);
      if (titleScore < 1.5) continue;
      const score = verticalDistance + horizontalDistance * 0.35 - titleScore * 8;
      if (score < bestScore) {
        bestScore = score;
        bestTitle = { ...candidate, id };
      }
    }

    if (!bestTitle) continue;

    const name = normalizeTitle(bestTitle.text);
    if (name.length < 3) continue;

    const normalized = name.toLowerCase();
    if (seenNames.has(normalized)) continue;

    seenNames.add(normalized);
    usedTitleLineIds.add(bestTitle.id);
    parsed.push({ nombre: name, precio: priceLine.price });
  }

  return parsed;
};

const buildProductsFromPlainText = (rawText = "") => {
  const lines = rawText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const parsed = [];
  const seenNames = new Set();
  const usedTitleIndexes = new Set();

  for (let i = 0; i < lines.length; i += 1) {
    const price = extractPriceFromText(lines[i]);
    if (!price) continue;

    let bestTitleIndex = -1;
    let bestTitleScore = -1000;
    for (let j = i - 1; j >= Math.max(0, i - 6); j -= 1) {
      if (usedTitleIndexes.has(j)) continue;
      if (!isLikelyTitle(lines[j])) continue;
      const score = titleCandidateScore(lines[j]);
      if (score > bestTitleScore) {
        bestTitleScore = score;
        bestTitleIndex = j;
      }
    }

    if (bestTitleIndex === -1) continue;
    const name = normalizeTitle(lines[bestTitleIndex]);
    if (!name || name.length < 3) continue;

    const normalized = name.toLowerCase();
    if (seenNames.has(normalized)) continue;

    seenNames.add(normalized);
    usedTitleIndexes.add(bestTitleIndex);
    parsed.push({ nombre: name, precio: price });
  }

  return parsed;
};


// 🔹 GET productos
router.get("/", async (req, res) => {
  const productos = await prisma.product.findMany({
    orderBy: { id: "desc" },
  });
  res.json(productos);
});


// 🔹 POST crear producto
router.post("/", upload.single("imagen"), async (req, res) => {
  try {
    const { nombre, precio, categoria } = req.body;
    const parsedPrice = parsePrice(precio);

    if (!nombre || !parsedPrice) {
      return res.status(400).json({ error: "Nombre y precio son obligatorios" });
    }

    const producto = await prisma.product.create({
      data: {
        nombre: nombre.trim(),
        precio: parsedPrice,
        imagen: req.file?.filename || null,
        categoria: categoria?.trim() || null,
      },
    });

    res.json(producto);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error creando producto" });
  }
});

// 🔹 POST crear productos desde flyer (OCR)
router.post("/from-flyer", upload.single("flyer"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Debes subir un flyer" });
  }

  const flyerPath = path.resolve("uploads", req.file.filename);
  const worker = await createWorker("spa");

  try {
    const { data } = await worker.recognize(flyerPath);
    let candidates = buildProductsFromFlyerOCR(data);
    if (candidates.length === 0) {
      candidates = buildProductsFromPlainText(data?.text || "");
    }
    if (candidates.length === 0) {
      return res.status(422).json({
        error: "No se detectaron productos con precio en el flyer",
      });
    }

    const created = await prisma.$transaction(
      candidates.map((item) =>
        prisma.product.create({
          data: {
            nombre: item.nombre,
            precio: item.precio,
            imagen: req.file.filename,
          },
        })
      )
    );

    res.status(201).json({
      message: "Productos creados desde flyer",
      total: created.length,
      productos: created,
    });
  } catch (error) {
    console.error("Error OCR flyer:", error);
    res.status(500).json({ error: "No se pudo procesar el flyer" });
  } finally {
    await worker.terminate();
  }
});


// routes/productRoutes.js

router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  console.log("🔥 DELETE recibido - ID:", id);

  try {
    if (isNaN(id) || id <= 0) {
      return res.status(400).json({ error: "ID inválido" });
    }

    // Verificar si existe
    const producto = await prisma.product.findUnique({ where: { id } });
    if (!producto) {
      console.log("Producto no encontrado");
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    await prisma.product.delete({ where: { id } });

    console.log("✅ Producto eliminado correctamente:", id);
    res.status(200).json({ success: true, message: "Producto eliminado" });

  } catch (error) {
    console.error("❌ Error eliminando producto:", error);
    res.status(500).json({ 
      success: false, 
      error: "Error interno del servidor",
      details: error.message 
    });
  }
});
export default router;
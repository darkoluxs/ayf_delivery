import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync("uploads", { recursive: true });
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});

const upload = multer({ storage });
const dataDir = path.resolve("data");
const publicationFile = path.resolve(dataDir, "publications.json");
const legacyPublicationFile = path.resolve(dataDir, "publication.json");

const readPublications = () => {
  try {
    const sourceFile = fs.existsSync(publicationFile)
      ? publicationFile
      : fs.existsSync(legacyPublicationFile)
        ? legacyPublicationFile
        : null;
    if (!sourceFile) return [];

    const raw = fs.readFileSync(sourceFile, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;

    // Compatibilidad con formato viejo (objeto unico publication.json)
    if (parsed && typeof parsed === "object") {
      return [
        {
          id: Number(parsed.id) || Date.now(),
          titulo: parsed.titulo || "Publicacion destacada",
          categoria: parsed.categoria || null,
          flyer: parsed.flyer || null,
          activa: true,
          createdAt: parsed.createdAt || parsed.updatedAt || new Date().toISOString(),
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        },
      ];
    }
    return [];
  } catch {
    return [];
  }
};

const savePublications = (value) => {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(publicationFile, JSON.stringify(value, null, 2), "utf8");
};

router.get("/", (req, res) => {
  const publications = readPublications().sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json(publications);
});

router.get("/current", (req, res) => {
  const publications = readPublications().sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const current = publications.find((p) => p.activa) || publications[0] || null;
  res.json(current);
});

router.post("/", upload.single("flyer"), (req, res) => {
  try {
    const { titulo, categoria } = req.body;
    const publications = readPublications();
    const next = {
      id: Date.now(),
      titulo: (titulo || "Publicacion destacada").trim(),
      categoria: (categoria || "").trim() || null,
      flyer: req.file?.filename || null,
      activa: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updated = publications.map((p) => ({ ...p, activa: false }));
    updated.unshift(next);
    savePublications(updated);
    res.status(201).json(next);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.patch("/:id", (req, res) => {
  try {
    const id = Number(req.params.id);
    const publications = readPublications();
    const idx = publications.findIndex((p) => p.id === id);
    if (idx === -1) return res.status(404).json({ error: "Publicacion no encontrada" });

    const { titulo, categoria, activa } = req.body;
    const updated = publications.map((p) => ({ ...p }));
    if (activa === true) {
      for (const p of updated) p.activa = false;
    }

    updated[idx] = {
      ...updated[idx],
      titulo: typeof titulo === "string" ? titulo.trim() : updated[idx].titulo,
      categoria: typeof categoria === "string" ? categoria.trim() || null : updated[idx].categoria,
      activa: typeof activa === "boolean" ? activa : updated[idx].activa,
      updatedAt: new Date().toISOString(),
    };

    savePublications(updated);
    res.json(updated[idx]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/:id", (req, res) => {
  try {
    const id = Number(req.params.id);
    const publications = readPublications();
    const filtered = publications.filter((p) => p.id !== id);
    savePublications(filtered);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;

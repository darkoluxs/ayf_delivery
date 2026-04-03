import express from "express";
import multer from "multer";

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

router.post("/", upload.single("imagen"), (req, res) => {
  console.log(req.file);

  if (!req.file) {
    return res.status(400).json({ error: "No file" });
  }

  res.json({
    message: "Imagen subida",
    file: req.file.filename,
  });
});

export default router;